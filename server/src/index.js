import dotenv from 'dotenv';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const uploadsDir = resolve(here, '../uploads');
mkdirSync(uploadsDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const extensions = {
      'image/jpeg': '.jpg',
      'image/png': '.png',
      'image/webp': '.webp'
    };

    const extension = extensions[file.mimetype];

    if (!extension) {
      return cb(new Error('Разрешены только JPG, PNG и WebP'));
    }

    cb(null, `${randomUUID()}${extension}`);
  }
});

const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024
  }
});

dotenv.config({ path: resolve(here, '../../.env') });
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';

const { Pool } = pg;
const pool = new Pool({ connectionString: process.env.DATABASE_URL || 'postgresql://sweetbalance:sweetbalance_dev@localhost:5432/sweetbalance' });
const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-change-this-secret';
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use(express.json({ limit: '1mb' }));
app.use('/uploads', express.static(uploadsDir));

const asyncRoute = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
function tokenFor(user) { return jwt.sign({ id:user.user_id, name:user.name, role:user.role }, JWT_SECRET, { expiresIn:'7d' }); }
function auth(required=true) { return (req,res,next) => {
  const header=req.headers.authorization;
  if (!header?.startsWith('Bearer ')) return required ? res.status(401).json({error:'Необходимо войти в аккаунт'}) : next();
  try { req.user=jwt.verify(header.slice(7),JWT_SECRET); next(); }
  catch { return res.status(401).json({error:'Сессия истекла. Войдите снова'}); }
}; }
function nutritionist(req,res,next) { if(req.user?.role!=='nutritionist') return res.status(403).json({error:'Доступ только для нутрициолога'}); next(); }
const userView = u => ({ id:u.user_id, name:u.name, email:u.email, role:u.role, avatar_path:u.avatar_path || null, diabetes_type:u.diabetes_type || null });

app.get('/api/health', asyncRoute(async(_req,res)=>{ await pool.query('SELECT 1'); res.json({status:'ok',database:'connected'}); }));
app.post('/api/auth/register', asyncRoute(async(req,res)=>{
  const {name,email,password}=req.body||{};
  if(!name?.trim() || !/^\S+@\S+\.\S+$/.test(email||'') || (password||'').length<8) return res.status(400).json({error:'Укажите имя, корректный email и пароль минимум из 8 символов'});
  const hash=await bcrypt.hash(password,12);
  try { const {rows}=await pool.query("INSERT INTO app_user(name,email,password_hash) VALUES($1,$2,$3) RETURNING *",[name.trim(),email.toLowerCase(),hash]); const user=rows[0]; res.status(201).json({token:tokenFor(user),user:userView(user)}); }
  catch(e){ if(e.code==='23505') return res.status(409).json({error:'Пользователь с таким email уже существует'}); throw e; }
}));
app.post('/api/auth/login', asyncRoute(async(req,res)=>{
  const {email,password}=req.body||{}; const {rows}=await pool.query('SELECT * FROM app_user WHERE email=$1',[String(email||'').toLowerCase()]);
  if(!rows[0] || !(await bcrypt.compare(password||'',rows[0].password_hash))) return res.status(401).json({error:'Неверный email или пароль'});
  res.json({token:tokenFor(rows[0]),user:userView(rows[0])});
}));
app.get('/api/auth/me',auth(),asyncRoute(async(req,res)=>{ const {rows}=await pool.query('SELECT * FROM app_user WHERE user_id=$1',[req.user.id]); if(!rows[0]) return res.status(401).json({error:'Аккаунт не найден'}); res.json({user:userView(rows[0])}); }));

const recipeSelect=`SELECT r.*, u.name AS author_name, COALESCE(AVG(rt.value),0)::numeric(3,2) AS average_rating, COUNT(DISTINCT rt.rating_id)::int AS rating_count, COUNT(DISTINCT c.comment_id)::int AS comment_count
FROM recipe r LEFT JOIN app_user u ON u.user_id=r.author_id LEFT JOIN rating rt ON rt.recipe_id=r.recipe_id LEFT JOIN comment c ON c.recipe_id=r.recipe_id`;
async function recipeDetails(client,id) {
 const {rows}=await client.query(`${recipeSelect} WHERE r.recipe_id=$1 GROUP BY r.recipe_id,u.name`,[id]); if(!rows[0]) return null;
 const ingredients=await client.query(`SELECT i.name,ri.quantity,ri.unit FROM recipe_ingredient ri JOIN ingredient i USING(ingredient_id) WHERE ri.recipe_id=$1 ORDER BY ri.recipe_ingredient_id`,[id]);
 return {...rows[0],ingredients:ingredients.rows};
}
app.get('/api/recipes/count',asyncRoute(async(_req,res)=>{ const {rows}=await pool.query("SELECT COUNT(*)::int AS count FROM recipe WHERE status='approved'"); res.json({count:rows[0].count}); }));
app.get('/api/recipes',asyncRoute(async(req,res)=>{
 const {q='',type='',category='',ingredient='',sort='newest',minRating='',maxRating='',minCalories='',maxCalories='',minMinutes='',maxMinutes='',minGi='',maxGi='',minCarbs='',maxCarbs=''}=req.query;
 const params=[]; const where=["r.status='approved'"];
 const add=(sql,v)=>{params.push(v);where.push(sql.replace('?',`$${params.length}`));};
 if(type && ['type1','type2','gestational'].includes(type)) add('?=ANY(r.diabetes_types)',type);
 if(category && category!=='Все') add('r.category=?',category);
 const tokens=String(q).trim().split(/\s+/).filter(Boolean);
 for(const token of tokens){ params.push(`%${token}%`); const n=params.length; where.push(`(r.title ILIKE $${n} OR r.description ILIKE $${n} OR EXISTS(SELECT 1 FROM recipe_ingredient x JOIN ingredient i USING(ingredient_id) WHERE x.recipe_id=r.recipe_id AND i.name ILIKE $${n}))`); }
 if(String(ingredient).trim()){params.push(`%${String(ingredient).trim()}%`);where.push(`EXISTS(SELECT 1 FROM recipe_ingredient x JOIN ingredient i USING(ingredient_id) WHERE x.recipe_id=r.recipe_id AND i.name ILIKE $${params.length})`);}
 const range=(field,min,max)=>{if(min!==''&&Number.isFinite(Number(min)))add(`COALESCE(${field},0)>=?`,Number(min));if(max!==''&&Number.isFinite(Number(max)))add(`COALESCE(${field},0)<=?`,Number(max));};
 range('(SELECT AVG(rt2.value) FROM rating rt2 WHERE rt2.recipe_id=r.recipe_id)',minRating,maxRating); range('r.calories',minCalories,maxCalories); range('r.prep_minutes',minMinutes,maxMinutes); range('r.gi',minGi,maxGi); range('r.carbs',minCarbs,maxCarbs);
 let order={newest:'r.created_at DESC',rating:'average_rating DESC, rating_count DESC',rating_low:'average_rating ASC',popular:'rating_count DESC, average_rating DESC',relevance:'average_rating DESC, rating_count DESC'}[sort]||'r.created_at DESC';
 if(String(q).trim() && sort==='relevance'){params.push(`%${String(q).trim()}%`);order=`CASE WHEN r.title ILIKE $${params.length} THEN 0 ELSE 1 END, average_rating DESC, rating_count DESC`;}
 const sql=`${recipeSelect} WHERE ${where.join(' AND ')} GROUP BY r.recipe_id,u.name ORDER BY ${order}`;
 const {rows}=await pool.query(sql,params); res.json({recipes:rows});
}));
app.get('/api/recipes/:id',asyncRoute(async(req,res)=>{ const recipe=await recipeDetails(pool,req.params.id); if(!recipe || recipe.status!=='approved') return res.status(404).json({error:'Рецепт не найден'}); const comments=await pool.query('SELECT c.comment_id,c.user_id,c.body,c.created_at,u.name,u.avatar_path FROM comment c JOIN app_user u USING(user_id) WHERE c.recipe_id=$1 ORDER BY c.created_at DESC',[req.params.id]); let myRating=null; if(req.headers.authorization?.startsWith('Bearer ')){try{const payload=jwt.verify(req.headers.authorization.slice(7),JWT_SECRET);const rated=await pool.query('SELECT value FROM rating WHERE recipe_id=$1 AND user_id=$2',[req.params.id,payload.id]);myRating=rated.rows[0]?.value??null;}catch{}} res.json({recipe,comments:comments.rows,myRating}); }));

app.post('/api/recipes', auth(), upload.single('image'), asyncRoute(async(req,res)=>{
 const b = req.body.recipe ? JSON.parse(req.body.recipe) : (req.body || {}); const required=['title','description','category','instructions'];
 if(required.some(k=>!b[k]) || !Array.isArray(b.ingredients) || !b.ingredients.length || !Array.isArray(b.diabetesTypes) || b.diabetesTypes.some(t=>!['type1','type2','gestational'].includes(t))) return res.status(400).json({error:'Заполните название, описание, категорию, состав и этапы приготовления'});
 if(b.ingredients.some(x=>!x.name?.trim() || !(Number(x.quantity)>0) || !x.unit)) return res.status(400).json({error:'Проверьте ингредиенты: название, количество и единица обязательны'});
 const client=await pool.connect();
 try { await client.query('BEGIN');
  const imagePath = req.file
  ? `/uploads/${req.file.filename}`
  : '/images/recipe-01.svg';
  const slug=`user-${Date.now()}-${Math.random().toString(36).slice(2,7)}`;
  const {rows}=await client.query(`INSERT INTO recipe(author_id,title,slug,description,category,diabetes_types,prep_minutes,servings,calories,protein,fat,carbs,gi,xe,image_path,instructions,status)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,'pending') RETURNING recipe_id`,[req.user.id,b.title.trim(),slug,b.description.trim(),b.category,Array.isArray(b.diabetesTypes)?b.diabetesTypes:[],Number(b.prepMinutes)||30,Number(b.servings)||4,Number(b.calories)||0,Number(b.protein)||0,Number(b.fat)||0,Number(b.carbs)||0,b.gi===''?null:Number(b.gi),b.xe===''?null:Number(b.xe),imagePath,b.instructions.filter(Boolean)]);
  const id=rows[0].recipe_id;
  for(const item of b.ingredients){ const ir=await client.query('INSERT INTO ingredient(name) VALUES($1) ON CONFLICT(name) DO UPDATE SET name=EXCLUDED.name RETURNING ingredient_id',[item.name.trim()]); await client.query('INSERT INTO recipe_ingredient(recipe_id,ingredient_id,quantity,unit) VALUES($1,$2,$3,$4)',[id,ir.rows[0].ingredient_id,Number(item.quantity),item.unit]); }
  await client.query('COMMIT'); res.status(201).json({message:'Рецепт отправлен нутрициологу на проверку',recipeId:id});
 } catch(e){ await client.query('ROLLBACK'); throw e; } finally { client.release(); }
}));


app.post('/api/recipes/:id/rating',auth(),asyncRoute(async(req,res)=>{
 const value=Number(req.body?.value); if(!Number.isInteger(value)||value<1||value>5) return res.status(400).json({error:'Оценка должна быть от 1 до 5'});
 const client=await pool.connect(); try { await client.query('BEGIN'); const locked=await client.query("SELECT recipe_id FROM recipe WHERE recipe_id=$1 AND status='approved' FOR SHARE",[req.params.id]); if(!locked.rowCount){await client.query('ROLLBACK');return res.status(409).json({error:'Рецепт больше не опубликован'});} const inserted=await client.query('INSERT INTO rating(user_id,recipe_id,value) VALUES($1,$2,$3) ON CONFLICT(user_id,recipe_id) DO NOTHING',[req.user.id,req.params.id,value]); await client.query('COMMIT'); res.json({message:inserted.rowCount?'Оценка сохранена':'Вы уже оценивали этот рецепт',alreadyRated:inserted.rowCount===0}); } catch(e){await client.query('ROLLBACK');throw e;} finally{client.release();}
}));
app.post('/api/recipes/:id/comments',auth(),asyncRoute(async(req,res)=>{
 const body=String(req.body?.body||'').trim(); if(!body) return res.status(400).json({error:'Комментарий не может быть пустым'});
 const client=await pool.connect(); try {await client.query('BEGIN'); const locked=await client.query("SELECT recipe_id FROM recipe WHERE recipe_id=$1 AND status='approved' FOR SHARE",[req.params.id]); if(!locked.rowCount){await client.query('ROLLBACK');return res.status(409).json({error:'Рецепт больше не опубликован'});} const {rows}=await client.query('INSERT INTO comment(user_id,recipe_id,body) VALUES($1,$2,$3) RETURNING comment_id,user_id,body,created_at',[req.user.id,req.params.id,body]); await client.query('COMMIT'); const person=await pool.query('SELECT name,avatar_path FROM app_user WHERE user_id=$1',[req.user.id]); res.status(201).json({comment:{...rows[0],...person.rows[0]}});}catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}));

// Profile settings, avatar and personal diabetes preference
app.patch('/api/profile',auth(),asyncRoute(async(req,res)=>{
 const {name,email,diabetesType,avatarPreset}=req.body||{}; if(avatarPreset && !['🌿','🍓','🍋','🫐','🥑','🌸'].includes(avatarPreset)) return res.status(400).json({error:'Неизвестный аватар'}); if(!name?.trim()||!/^\S+@\S+\.\S+$/.test(email||'')) return res.status(400).json({error:'Укажите имя и корректный email'});
 if(diabetesType!==undefined && diabetesType!==null && !['type1','type2','gestational'].includes(diabetesType)) return res.status(400).json({error:'Неизвестный тип диабета'});
 try{const {rows}=await pool.query('UPDATE app_user SET name=$1,email=$2,diabetes_type=$3,avatar_path=COALESCE($4,avatar_path) WHERE user_id=$5 RETURNING *',[name.trim(),email.trim().toLowerCase(),diabetesType||null,avatarPreset?`preset:${avatarPreset}`:null,req.user.id]);res.json({user:userView(rows[0])});}catch(e){if(e.code==='23505')return res.status(409).json({error:'Этот email уже используется'});throw e;}
}));
app.patch('/api/profile/password',auth(),asyncRoute(async(req,res)=>{const {currentPassword,newPassword}=req.body||{};if(!newPassword||newPassword.length<8)return res.status(400).json({error:'Новый пароль должен содержать минимум 8 символов'});const {rows}=await pool.query('SELECT password_hash FROM app_user WHERE user_id=$1',[req.user.id]);if(!rows[0]||!(await bcrypt.compare(currentPassword||'',rows[0].password_hash)))return res.status(400).json({error:'Текущий пароль указан неверно'});const hash=await bcrypt.hash(newPassword,12);await pool.query('UPDATE app_user SET password_hash=$1 WHERE user_id=$2',[hash,req.user.id]);res.json({message:'Пароль изменён'});}));
app.post('/api/profile/avatar',auth(),upload.single('avatar'),asyncRoute(async(req,res)=>{if(!req.file)return res.status(400).json({error:'Выберите файл'});const path=`/uploads/${req.file.filename}`;const {rows}=await pool.query('UPDATE app_user SET avatar_path=$1 WHERE user_id=$2 RETURNING *',[path,req.user.id]);res.json({user:userView(rows[0])});}));
app.delete('/api/profile/avatar',auth(),asyncRoute(async(req,res)=>{const {rows}=await pool.query('UPDATE app_user SET avatar_path=NULL WHERE user_id=$1 RETURNING *',[req.user.id]);res.json({user:userView(rows[0])});}));
app.get('/api/my/comments',auth(),asyncRoute(async(req,res)=>{const {rows}=await pool.query('SELECT c.comment_id,c.body,c.created_at,r.recipe_id,r.title FROM comment c JOIN recipe r USING(recipe_id) WHERE c.user_id=$1 ORDER BY c.created_at DESC',[req.user.id]);res.json({comments:rows});}));
app.delete('/api/comments/:id',auth(),asyncRoute(async(req,res)=>{const {rowCount}=await pool.query('DELETE FROM comment WHERE comment_id=$1 AND user_id=$2',[req.params.id,req.user.id]);if(!rowCount)return res.status(404).json({error:'Комментарий не найден или принадлежит другому пользователю'});res.json({message:'Комментарий удалён'});}));
app.delete('/api/recipes/:id/rating',auth(),asyncRoute(async(req,res)=>{const {rowCount}=await pool.query('DELETE FROM rating WHERE recipe_id=$1 AND user_id=$2',[req.params.id,req.user.id]);res.json({message:rowCount?'Оценка отменена':'Оценка уже отсутствует'});}));
app.put('/api/recipes/:id/rating',auth(),asyncRoute(async(req,res)=>{const value=Number(req.body?.value);if(!Number.isInteger(value)||value<1||value>5)return res.status(400).json({error:'Оценка должна быть от 1 до 5'});const {rows}=await pool.query("INSERT INTO rating(user_id,recipe_id,value) SELECT $1,$2,$3 WHERE EXISTS(SELECT 1 FROM recipe WHERE recipe_id=$2 AND status='approved') ON CONFLICT(user_id,recipe_id) DO UPDATE SET value=EXCLUDED.value RETURNING value",[req.user.id,req.params.id,value]);if(!rows[0])return res.status(404).json({error:'Рецепт не найден'});res.json({message:'Оценка обновлена',value});}));
app.put('/api/my/recipes/:id',auth(),upload.single('image'),asyncRoute(async(req,res)=>{
 const b=req.body.recipe?JSON.parse(req.body.recipe):(req.body||{});if(!b.title?.trim()||!b.description?.trim()||!Array.isArray(b.ingredients)||!b.ingredients.length||!Array.isArray(b.instructions)||!b.instructions.length)return res.status(400).json({error:'Заполните основные поля, ингредиенты и шаги'});
 const client=await pool.connect();try{await client.query('BEGIN');const owned=await client.query("SELECT recipe_id,image_path FROM recipe WHERE recipe_id=$1 AND author_id=$2 AND status='rework' FOR UPDATE",[req.params.id,req.user.id]);if(!owned.rowCount){await client.query('ROLLBACK');return res.status(404).json({error:'Редактировать можно только возвращённый на доработку рецепт'});}const imagePath=req.file?`/uploads/${req.file.filename}`:owned.rows[0].image_path;
 await client.query(`UPDATE recipe SET title=$1,description=$2,category=$3,diabetes_types=$4,prep_minutes=$5,servings=$6,calories=$7,protein=$8,fat=$9,carbs=$10,gi=$11,xe=$12,image_path=$13,instructions=$14,status='pending',moderation_note=NULL,updated_at=NOW() WHERE recipe_id=$15`,[b.title.trim(),b.description.trim(),b.category,Array.isArray(b.diabetesTypes)?b.diabetesTypes:[],Number(b.prepMinutes)||30,Number(b.servings)||4,Number(b.calories)||0,Number(b.protein)||0,Number(b.fat)||0,Number(b.carbs)||0,b.gi===''?null:Number(b.gi),b.xe===''?null:Number(b.xe),imagePath,b.instructions.filter(Boolean),req.params.id]);
 await client.query('DELETE FROM recipe_ingredient WHERE recipe_id=$1',[req.params.id]);for(const item of b.ingredients){if(!item.name?.trim()||!(Number(item.quantity)>0)||!item.unit)throw new Error('Проверьте ингредиенты');const ir=await client.query('INSERT INTO ingredient(name) VALUES($1) ON CONFLICT(name) DO UPDATE SET name=EXCLUDED.name RETURNING ingredient_id',[item.name.trim()]);await client.query('INSERT INTO recipe_ingredient(recipe_id,ingredient_id,quantity,unit) VALUES($1,$2,$3,$4)',[req.params.id,ir.rows[0].ingredient_id,Number(item.quantity),item.unit]);}await client.query('COMMIT');res.json({message:'Исправленный рецепт отправлен на повторную проверку'});
 }catch(e){await client.query('ROLLBACK');throw e;}finally{client.release();}
}));
app.get('/api/my/recipes/:id',auth(),asyncRoute(async(req,res)=>{const recipe=await recipeDetails(pool,req.params.id);if(!recipe||Number(recipe.author_id)!==Number(req.user.id))return res.status(404).json({error:'Рецепт не найден'});res.json({recipe});}));
app.get('/api/my/recipes',auth(),asyncRoute(async(req,res)=>{const {rows}=await pool.query('SELECT recipe_id,title,status,moderation_note,created_at,image_path FROM recipe WHERE author_id=$1 ORDER BY created_at DESC',[req.user.id]);res.json({recipes:rows});}));
app.get('/api/moderation',auth(),nutritionist,asyncRoute(async(_req,res)=>{ const {rows}=await pool.query("SELECT r.recipe_id,r.title,r.description,r.image_path,r.category,r.prep_minutes,r.servings,r.calories,r.protein,r.fat,r.carbs,r.gi,r.xe,r.instructions,r.diabetes_types,r.created_at,u.name AS author_name FROM recipe r LEFT JOIN app_user u ON u.user_id=r.author_id WHERE r.status IN ('pending','rework') ORDER BY r.created_at ASC"); const items=[]; for(const row of rows){const ing=await pool.query('SELECT i.name,ri.quantity,ri.unit FROM recipe_ingredient ri JOIN ingredient i USING(ingredient_id) WHERE ri.recipe_id=$1',[row.recipe_id]);items.push({...row,ingredients:ing.rows});} res.json({recipes:items}); }));
app.patch('/api/moderation/:id',auth(),nutritionist,asyncRoute(async(req,res)=>{
 const {decision,note='',diabetesTypes}=req.body||{}; if(diabetesTypes!==undefined&&(!Array.isArray(diabetesTypes)||diabetesTypes.some(t=>!['type1','type2','gestational'].includes(t))))return res.status(400).json({error:'Проверьте выбранные типы диабета'}); if(!['approved','rework'].includes(decision)) return res.status(400).json({error:'Неизвестное решение'}); if(decision==='rework'&&!note.trim()) return res.status(400).json({error:'Укажите, что нужно исправить'});
 const {rowCount}=await pool.query("UPDATE recipe SET status=$1,moderation_note=$2,diabetes_types=COALESCE($5,diabetes_types),reviewed_by=$3,reviewed_at=NOW(),updated_at=NOW() WHERE recipe_id=$4 AND status IN ('pending','rework')",[decision,note.trim()||null,req.user.id,req.params.id,Array.isArray(diabetesTypes)?diabetesTypes:null]); if(!rowCount)return res.status(404).json({error:'Рецепт не найден или уже проверен'}); res.json({message:decision==='approved'?'Рецепт опубликован':'Рецепт возвращён на доработку'});
}));

app.use((err,_req,res,_next)=>{ console.error(err); res.status(500).json({error:'Внутренняя ошибка сервера'}); });
async function bootstrap(){
 await pool.query('SELECT 1');
 const email=process.env.NUTRITIONIST_EMAIL||'nutritionist@sweetbalance.local'; const password=process.env.NUTRITIONIST_PASSWORD||'ChangeMe123!';
 const hash=await bcrypt.hash(password,12);
 await pool.query("INSERT INTO app_user(name,email,password_hash,role) VALUES('Нутрициолог проекта',$1,$2,'nutritionist') ON CONFLICT(email) DO UPDATE SET password_hash=EXCLUDED.password_hash,role='nutritionist'",[email,hash]);
 app.listen(PORT,()=>console.log(`SweetBalance API: http://localhost:${PORT}`));
}
bootstrap().catch(err=>{console.error('Не удалось подключиться к PostgreSQL:',err.message);process.exit(1);});
