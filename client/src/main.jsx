import React,{useEffect,useMemo,useState} from 'react';
import{createRoot}from'react-dom/client';
import{Search,ArrowRight,ArrowUpRight,Clock3,Users,Heart,ChefHat,Leaf,Menu,X,UserRound,LogOut,Plus,Star,MessageCircle,SlidersHorizontal,BookOpen,ShieldCheck,Check,ChevronDown,Send,LockKeyhole,ArrowLeft, Sparkles}from'lucide-react';
import './styles.css';
const API='http://localhost:4000/api';
const tokenKey='sweetbalance_token';
const imageUrl = (path) => {
  if (!path) return '/images/recipe-01.svg';

  if (path.startsWith('/uploads/')) {
    return `http://localhost:4000${path}`;
  }

  return path;
};
async function api(path, options = {}) {
  const token = localStorage.getItem(tokenKey);
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  const res = await fetch(API + path, {
    ...options,
    headers
  });

  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.error || 'Не удалось выполнить запрос');
  }

  return data;
}
const typeLabels={type1:'Диабет 1 типа',type2:'Диабет 2 типа',gestational:'Гестационный диабет'};
function App(){
 const [recipes,setRecipes]=useState([]),[query,setQuery]=useState(''),[ingredient,setIngredient]=useState(''),[type,setType]=useState(''),[category,setCategory]=useState('Все'),[page,setPage]=useState('home'),[selected,setSelected]=useState(null),[comments,setComments]=useState([]),[user,setUser]=useState(null),[authOpen,setAuthOpen]=useState(false),[authMode,setAuthMode]=useState('login'),[formError,setFormError]=useState(''),[notice,setNotice]=useState(''),[mobileMenu,setMobileMenu]=useState(false),[moderation,setModeration]=useState([]),[myRecipes,setMyRecipes]=useState([]),[myComments,setMyComments]=useState([]),[recipeCount,setRecipeCount]=useState(0),[myRating,setMyRating]=useState(null),[commentSending,setCommentSending]=useState(false),[sort,setSort]=useState('newest'),[filters,setFilters]=useState({minRating:'',maxRating:'',minCalories:'',maxCalories:'',minMinutes:'',maxMinutes:'',minGi:'',maxGi:'',minCarbs:'',maxCarbs:''}),[loading,setLoading]=useState(true);
 const categories=['Все','Чизкейки','Выпечка','Печенье','Запеканки','Десерты','Муссы','Тарты','Конфеты','Мороженое','Пудинги','Пироги','Завтраки','Быстрые десерты','Суфле'];
 async function loadRecipes(){setLoading(true);try{const p=new URLSearchParams();if(query)p.set('q',query);if(ingredient)p.set('ingredient',ingredient);if(type)p.set('type',type);if(category!=='Все')p.set('category',category);p.set('sort',sort);Object.entries(filters).forEach(([k,v])=>{if(v!=='')p.set(k,v)});const [d,c]=await Promise.all([api('/recipes?'+p),api('/recipes/count')]);setRecipes(d.recipes);setRecipeCount(c.count);}catch(e){setNotice(e.message);}finally{setLoading(false);}}
 useEffect(()=>{const t=setTimeout(loadRecipes,220);return()=>clearTimeout(t)},[query,ingredient,type,category,sort,filters]);
 useEffect(()=>{const token=localStorage.getItem(tokenKey);if(token)api('/auth/me').then(d=>setUser(d.user)).catch(()=>localStorage.removeItem(tokenKey));},[]);
 useEffect(()=>{if(notice){const t=setTimeout(()=>setNotice(''),4200);return()=>clearTimeout(t)}},[notice]);
 async function openRecipe(id){try{const d=await api('/recipes/'+id);setSelected(d.recipe);setComments(d.comments);setMyRating(d.myRating);setPage('recipe');window.scrollTo(0,0);}catch(e){setNotice(e.message)}}
 async function signIn(e){e.preventDefault();setFormError('');const fd=new FormData(e.currentTarget);try{const d=await api('/auth/'+authMode,{method:'POST',body:JSON.stringify(Object.fromEntries(fd))});localStorage.setItem(tokenKey,d.token);setUser(d.user);setAuthOpen(false);setNotice('Вы вошли в аккаунт');}catch(e){setFormError(e.message)}}
 function logout(){localStorage.removeItem(tokenKey);setUser(null);setPage('home');setNotice('Вы вышли из аккаунта');}
 async function openAccount(){if(!user){setAuthOpen(true);return;}if(user.role==='nutritionist'){try{const d=await api('/moderation');setModeration(d.recipes);setPage('moderation');}catch(e){setNotice(e.message)}}else{try{const [d,c]=await Promise.all([api('/my/recipes'),api('/my/comments')]);setMyRecipes(d.recipes);setMyComments(c.comments);setPage('account');}catch(e){setNotice(e.message)}}window.scrollTo(0,0)}
 async function rate(id,value){try{const method=myRating?'PUT':'POST';const d=await api(`/recipes/${id}/rating`,{method,body:JSON.stringify({value})});setMyRating(value);setNotice(d.message);const refreshed=await api('/recipes/'+id);setSelected(refreshed.recipe);setComments(refreshed.comments);}catch(e){setNotice(e.message)}}
 async function cancelRating(id){try{const d=await api(`/recipes/${id}/rating`,{method:'DELETE'});setMyRating(null);setNotice(d.message);const refreshed=await api('/recipes/'+id);setSelected(refreshed.recipe);setComments(refreshed.comments);}catch(e){setNotice(e.message)}}
 async function addComment(e){e.preventDefault();if(commentSending)return;const form=e.currentTarget;const body=new FormData(form).get('body');setCommentSending(true);try{const d=await api(`/recipes/${selected.recipe_id}/comments`,{method:'POST',body:JSON.stringify({body})});setComments(prev=>[d.comment,...prev]);form.reset();setNotice('Комментарий добавлен');const mine=await api('/my/comments');setMyComments(mine.comments);}catch(e){setNotice(e.message)}finally{setCommentSending(false)}}
 async function deleteComment(id){if(!window.confirm('Удалить этот комментарий?'))return;try{await api(`/comments/${id}`,{method:'DELETE'});setComments(prev=>prev.filter(c=>c.comment_id!==id));const mine=await api('/my/comments');setMyComments(mine.comments);setNotice('Комментарий удалён');}catch(e){setNotice(e.message)}}
 async function moderate(id,decision,note='',diabetesTypes){try{await api(`/moderation/${id}`,{method:'PATCH',body:JSON.stringify({decision,note,diabetesTypes})});setModeration(moderation.filter(x=>x.recipe_id!==id));const count=await api('/recipes/count');setRecipeCount(count.count);await loadRecipes();setNotice(decision==='approved'?'Рецепт опубликован':'Рецепт возвращён на доработку');}catch(e){setNotice(e.message)}}
 const featured=useMemo(()=>recipes.slice(0,4),[recipes]);
 const go=(p)=>{setPage(p);setSelected(null);setMobileMenu(false);window.scrollTo(0,0)};
 return <><header className="header"><div className="nav-wrap"><button className="brand" onClick={()=>go('home')}><span className="brand-mark"><Leaf size={19}/></span><span>sweet<span>balance</span></span></button><nav className={mobileMenu?'nav open':'nav'}><button onClick={()=>go('home')} className={page==='home'?'active':''}>Главная</button><button onClick={()=>{go('catalog');setCategory('Все')}} className={page==='catalog'?'active':''}>Рецепты</button><button onClick={()=>go('about')}>О проекте</button></nav><div className="nav-actions"><button className="account-btn" onClick={openAccount}>{user?<><Avatar user={user}/><span>{user.name.split(' ')[0]}</span></>:<><UserRound size={17}/><span>Войти</span></>}</button>{user&&<button className="icon-btn logout" title="Выйти" onClick={logout}><LogOut size={17}/></button>}<button className="mobile-toggle" onClick={()=>setMobileMenu(!mobileMenu)}>{mobileMenu?<X/>:<Menu/>}</button></div></div></header>
 {page==='home'&&<><main><section className="hero hero-editorial">
  <div className="hero-copy hero-editorial-copy">
    <div className="hero-kicker"><span></span> SWEETBALANCE · ВКУС С ЗАБОТОЙ О СЕБЕ</div>
    <h1>Десерт, который<br/>вписывается в <em>баланс.</em></h1>
    <p className="hero-lead">Любимые домашние сладости — с понятными ингредиентами, точными порциями и пищевой информацией без сложных терминов.</p>
    <div className="hero-actions hero-editorial-actions">
      <button className="primary-btn" onClick={()=>go('catalog')}>Открыть рецепты <ArrowRight size={17}/></button>
      <span className="hero-note"><span className="hero-note-mark">✳</span> Уже {recipeCount} рецептов в коллекции</span>
    </div>
    <div className="hero-editorial-bottom">
      <div><b>{recipeCount}</b><span>рецептов<br/>в коллекции</span></div>
      <div><b>3</b><span>типа питания<br/>учтены</span></div>
      <div><b>01</b><span>понятный состав<br/>каждого блюда</span></div>
    </div>
  </div>
  <div className="hero-art hero-editorial-art">
    <div className="hero-photo hero-editorial-photo"><img src="/images/recipes/recipe-01.jpg" alt="Домашний ягодный чизкейк"/></div>
    <div className="hero-photo-caption"><span>ИСТОРИЯ ВКУСА · № 01</span><b>Ягодный чизкейк</b><small>Нежный десерт для особенного момента</small></div>
    <div className="hero-nutrition-note"><span className="hero-nutrition-icon"><Leaf size={17}/></span><span><b>Осознанный выбор</b><small>КБЖУ · ГИ · ХЕ в каждом рецепте</small></span><Check size={17}/></div>
    <div className="hero-stamp">ВКУСНО<br/>И В БАЛАНСЕ</div>
  </div>
</section>
 <section className="trust-strip"><div><ShieldCheck/><span><b>Проверенные публикации</b><small>Пользовательские рецепты проходят модерацию</small></span></div><div><BookOpen/><span><b>Понятный состав</b><small>Количество каждого ингредиента</small></span></div><div><Heart/><span><b>Осознанный выбор</b><small>Пищевая информация в карточке</small></span></div></section>
 <section className="section featured-section"><div className="section-head"><div><div className="eyebrow">ВЫБИРАЙТЕ И ПРОБУЙТЕ</div><h2>Популярные <em>рецепты</em></h2><p>Вдохновение для домашней кухни — от нежных муссов до ароматной выпечки.</p></div><button className="text-link" onClick={()=>go('catalog')}>Все рецепты <ArrowUpRight size={17}/></button></div><div className="recipe-grid">{featured.map(r=><RecipeCard key={r.recipe_id} recipe={r} onClick={()=>openRecipe(r.recipe_id)}/>)}</div></section>
 <section className="ingredient-banner"><div><div className="eyebrow light">ГОТОВИМ ИЗ ТОГО, ЧТО ЕСТЬ</div><h2>Что найдётся<br/>у вас на кухне?</h2><p>Введите ингредиент — и мы покажем рецепты, в которых он используется.</p><div className="banner-search"><Search size={18}/><input value={ingredient} onChange={e=>setIngredient(e.target.value)} placeholder="Например, творог или яблоки"/><button onClick={()=>go('catalog')}>Найти</button></div></div><div className="ingredient-art"><span>🥣</span><span>🍓</span><span>🥜</span><span>🥛</span></div></section>
 <section className="section categories-section" id="about"><div className="section-head"><div><div className="eyebrow">ПРОСТО НАЙТИ СВОЁ</div><h2>Разделы <em>рецептов</em></h2></div></div><div className="category-grid">{[['🍰','Чизкейки','Нежные и сливочные'],['🍪','Печенье','К чаю и кофе'],['🧁','Выпечка','Домашняя классика'],['🍮','Пудинги','Лёгкие десерты']].map(([emoji,title,sub])=><button className="category-tile" key={title} onClick={()=>{setCategory(title);go('catalog')}}><span>{emoji}</span><b>{title}</b><small>{sub}</small><ArrowUpRight size={17}/></button>)}</div></section>
 <section className="disclaimer"><ShieldCheck size={22}/><p><b>Важно:</b> пищевая ценность, гликемический индекс и хлебные единицы в карточках являются ориентировочными данными. Они не заменяют индивидуальные рекомендации врача или диетолога. Учитывайте личный план питания и состав конкретных продуктов.</p></section></main><Footer go={go}/></>}
 {page==='catalog'&&<main className="page-shell"><div className="page-title"><div className="eyebrow">КОЛЛЕКЦИЯ SWEETBALANCE</div><h1>Каталог <em>рецептов</em></h1><p>Подберите десерт по ингредиентам или выберите нужный раздел.</p></div><div className="catalog-tools"><div className="search-box"><Search size={19}/><input placeholder="Название или ингредиент..." value={query} onChange={e=>setQuery(e.target.value)}/>{query&&<button onClick={()=>setQuery('')}><X size={16}/></button>}</div><div className="select-wrap"><SlidersHorizontal size={17}/><select value={type} onChange={e=>setType(e.target.value)}><option value="">Все разделы питания</option>{Object.entries(typeLabels).map(([v,l])=><option value={v} key={v}>{l}</option>)}</select><ChevronDown size={15}/></div></div><div className="filter-panel"><label>Сортировка<select value={sort} onChange={e=>setSort(e.target.value)}><option value="newest">Сначала новые</option><option value="rating">Сначала с высоким рейтингом</option><option value="rating_low">Сначала с низким рейтингом</option><option value="popular">По числу оценок</option><option value="relevance">По релевантности / популярности</option></select></label>{[['Рейтинг','minRating','maxRating'],['Калории','minCalories','maxCalories'],['Время, мин','minMinutes','maxMinutes'],['ГИ','minGi','maxGi'],['Углеводы, г','minCarbs','maxCarbs']].map(([label,min,max])=><label key={min}>{label}<span className="range-inputs"><input type="number" min="0" placeholder="От" value={filters[min]} onChange={e=>setFilters(f=>({...f,[min]:e.target.value}))}/><input type="number" min="0" placeholder="До" value={filters[max]} onChange={e=>setFilters(f=>({...f,[max]:e.target.value}))}/></span></label>)}<button className="text-link" onClick={()=>{setFilters({minRating:'',maxRating:'',minCalories:'',maxCalories:'',minMinutes:'',maxMinutes:'',minGi:'',maxGi:'',minCarbs:'',maxCarbs:''});setSort('newest');setQuery('');setIngredient('');setType('');setCategory('Все')}}>Сбросить фильтры</button></div><div className="chips">{categories.map(c=><button key={c} className={category===c?'chip active':'chip'} onClick={()=>setCategory(c)}>{c}</button>)}</div><div className="results-line"><span>{loading?'Загружаем...':`${recipes.length} ${plural(recipes.length,'рецепт','рецепта','рецептов')}`}</span><span>Состав и пищевая информация в каждой карточке</span></div>{loading?<div className="empty-state">Загружаем рецепты...</div>:recipes.length?<div className="recipe-grid">{recipes.map(r=><RecipeCard key={r.recipe_id} recipe={r} onClick={()=>openRecipe(r.recipe_id)}/>)}</div>:<div className="empty-state"><span>🍰</span><h3>Пока ничего не нашлось</h3><p>Попробуйте изменить ингредиент или фильтры.</p><button className="primary-btn" onClick={()=>{setQuery('');setIngredient('');setType('');setCategory('Все')}}>Сбросить фильтры</button></div>}</main>}

{page === 'recipe' && selected && (
  <main className="page-shell">
    <button className="back-link" onClick={() => go('catalog')}>
      <ArrowLeft size={17} /> Все рецепты
    </button>

    <div className="recipe-detail">
      <div className="detail-image">
        <img
          src={imageUrl(selected.image_path)}
          alt={selected.title}
        />
        <span className="image-label">{selected.category}</span>
      </div>

      <div className="detail-content">
        <div className="eyebrow">РЕЦЕПТ SWEETBALANCE</div>{selected.status==='rework'&&<button className="primary-btn" onClick={()=>{setPage('edit');window.scrollTo(0,0)}}>Исправить рецепт</button>}
        <h1>{selected.title}</h1>
        <p className="detail-desc">{selected.description}</p>{selected.status==='rework'&&selected.moderation_note&&<div className="moderation-private-note"><b>Комментарий нутрициолога:</b><p>{selected.moderation_note}</p></div>}

        <div className="detail-meta">
          <span><Clock3 size={16} />{selected.prep_minutes} мин.</span>
          <span><Users size={16} />{selected.servings} порций</span>
          <span>
            <Star size={16} />
            {Number(selected.average_rating).toFixed(1)} ({selected.rating_count})
          </span>
        </div>

        <div className="nutrition-grid">
          <Nutrient label="Калории" value={selected.calories} unit="ккал" />
          <Nutrient label="Белки" value={selected.protein} unit="г" />
          <Nutrient label="Жиры" value={selected.fat} unit="г" />
          <Nutrient label="Углеводы" value={selected.carbs} unit="г" />
          <Nutrient label="ГИ" value={selected.gi ?? '—'} unit="" />
          <Nutrient label="ХЕ" value={selected.xe ?? '—'} unit="" />
        </div>

        <div className="type-tags">
          {(selected.diabetes_types || []).map(t => (
            <span key={t}>{typeLabels[t]}</span>
          ))}
        </div>


      </div>
    </div>

    <div className="detail-columns">
      <section className="detail-panel">
        <div className="panel-title">
          <h2>Ингредиенты</h2>
          <span>{selected.ingredients?.length || 0} позиций</span>
        </div>

        <ul className="ingredient-list">
          {selected.ingredients?.map((x, i) => (
            <li key={i}>
              <span>{x.name}</span>
              <b>{Number(x.quantity)} {x.unit}</b>
            </li>
          ))}
        </ul>
      </section>

      <section className="detail-panel">
        <div className="panel-title">
          <h2>Приготовление</h2>
          <span>{selected.instructions?.length || 0} шагов</span>
        </div>

        <ol className="steps-list">
          {selected.instructions?.map((s, i) => (
            <li key={i}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <p>{s}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>

    <div className="disclaimer detail-disclaimer">
      <ShieldCheck size={20} />
      <p>
        Пищевая ценность, ГИ и ХЕ — ориентировочные значения для указанной порции.
        Фактические показатели зависят от продуктов и способа приготовления.
        Рецепт не является медицинской рекомендацией.
      </p>
    </div>

    {selected.status && selected.status!=='approved' && <div className="moderation-private-note"><Status status={selected.status}/>{selected.moderation_note&&<p>{selected.moderation_note}</p>}<span>Этот рецепт пока не опубликован. Комментарии и оценки станут доступны после публикации.</span></div>}
    {(!selected.status || selected.status==='approved') && <section className="comments-section">
      <div className="section-head">
        <div>
          <div className="eyebrow">ОБРАТНАЯ СВЯЗЬ</div>
          <h2>Отзывы и оценки</h2>
        </div>
        <span>{comments.length}</span>
      </div>

      {user && selected.status==='approved' && <div className="rating-row review-rating-row"><b>Ваша оценка</b><div>{[1,2,3,4,5].map(n=><button key={n} className={myRating>=n?'selected-star':''} onClick={()=>rate(selected.recipe_id,n)} aria-label={`Оценить на ${n}`}><Star size={22} fill={myRating>=n?'currentColor':'none'}/></button>)}</div>{myRating&&<button className="cancel-rating" onClick={()=>cancelRating(selected.recipe_id)}>Отменить оценку</button>}</div>}
      {user ? (
        <form className="comment-form" onSubmit={addComment}>
          <textarea
            name="body"
            placeholder="Поделитесь впечатлениями или задайте вопрос..."
            required
          />
          <button className="primary-btn" type="submit" disabled={commentSending}>
            {commentSending?'Отправляем...':'Отправить'} <Send size={16} />
          </button>
        </form>
      ) : (
        <div className="login-hint">
          Чтобы оставить комментарий,{' '}
          <button onClick={() => setAuthOpen(true)}>войдите в аккаунт</button>.
        </div>
      )}

      {comments.map(c => (
        <div className="comment" key={c.comment_id}>
          <Avatar user={c}/>
          <div>
            <b>{c.name}</b>
            <small>{new Date(c.created_at).toLocaleDateString('ru-RU')}</small>
            <p>{c.body}</p>
            {user?.id===c.user_id&&<button className="delete-comment" onClick={()=>deleteComment(c.comment_id)}>Удалить</button>}
          </div>
        </div>
      ))}
    </section>}
  </main>
)}
 {page==='account'&&<main className="page-shell"><div className="page-title"><div className="eyebrow">ЛИЧНЫЙ КАБИНЕТ</div><h1>Здравствуйте, <em>{user?.name}</em></h1><p>Настройте профиль, следите за рецептами и своими отзывами.</p></div><section className="profile-panel"><h2>Мой профиль</h2><div className="profile-head"><Avatar user={user}/><div><b>{user?.name}</b><small>{user?.email}</small></div></div><div className="avatar-picker"><b>Выберите аватар</b>{['🌿','🍓','🍋','🫐','🥑','🌸'].map(v=><button type="button" key={v} className="preset-avatar" onClick={async()=>{try{const d=await api('/profile',{method:'PATCH',body:JSON.stringify({name:user.name,email:user.email,diabetesType:user.diabetes_type,avatarPreset:v})});setUser(d.user);setNotice('Аватар обновлён')}catch(e){setNotice(e.message)}}}>{v}</button>)}<label className="upload-avatar">Загрузить фото<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e=>{const file=e.target.files[0];if(!file)return;if(file.size>5*1024*1024){setNotice('Размер аватара не должен превышать 5 МБ');return;}const fd=new FormData();fd.append('avatar',file);try{const d=await api('/profile/avatar',{method:'POST',body:fd});setUser(d.user);setNotice('Фото профиля обновлено')}catch(err){setNotice(err.message)}e.target.value=''}}/></label><button type="button" className="cancel-rating" onClick={async()=>{try{const d=await api('/profile/avatar',{method:'DELETE'});setUser(d.user);setNotice('Аватар удалён')}catch(e){setNotice(e.message)}}}>Удалить аватар</button></div><ProfileSettings user={user} onSave={async data=>{const d=await api('/profile',{method:'PATCH',body:JSON.stringify(data)});setUser(d.user);setNotice('Профиль обновлён')}} onPassword={async data=>{const d=await api('/profile/password',{method:'PATCH',body:JSON.stringify(data)});setNotice(d.message)}}/></section><div className="account-actions"><div><h2>Мои рецепты</h2><p>Статус публикации и комментарии нутрициолога.</p></div><button className="primary-btn" onClick={()=>go('submit')}><Plus size={17}/> Добавить рецепт</button></div><div className="my-list">{myRecipes.length?myRecipes.map(r=><button className="my-row my-row-button" key={r.recipe_id} onClick={async()=>{if(r.status==='approved'){await openRecipe(r.recipe_id);return;}try{const d=await api(`/my/recipes/${r.recipe_id}`);setSelected(d.recipe);setMyRating(null);setPage('recipe');setComments([]);window.scrollTo(0,0)}catch(e){setNotice(e.message)}}}><div><b>{r.title}</b><small>{new Date(r.created_at).toLocaleDateString('ru-RU')}</small>{r.moderation_note&&<p>{r.moderation_note}</p>}</div><Status status={r.status}/></button>):<div className="empty-state"><span>📝</span><h3>Вы ещё не добавляли рецепты</h3><p>Поделитесь своим любимым десертом с сообществом.</p></div>}</div><div className="account-actions"><div><h2>Мои комментарии</h2><p>Все ваши отзывы и переходы к рецептам.</p></div></div><div className="my-list">{myComments.length?myComments.map(c=><div className="my-row" key={c.comment_id}><div><b>{c.title}</b><p>{c.body}</p><small>{new Date(c.created_at).toLocaleDateString('ru-RU')}</small></div><button className="text-link" onClick={()=>openRecipe(c.recipe_id)}>К рецепту <ArrowRight size={15}/></button></div>):<div className="empty-state"><p>Вы пока не оставляли комментариев.</p></div>}</div></main>}

{page === 'submit' && (
  <main className="page-shell">
    <button className="back-link" onClick={() => go('account')}>
      <ArrowLeft size={17} /> В личный кабинет
    </button>

    <div className="page-title">
      <div className="eyebrow">ВАШ ВКЛАД В КОЛЛЕКЦИЮ</div>
      <h1>Добавить <em>рецепт</em></h1>
      <p>
        Заполните карточку. После отправки рецепт появится
        в кабинете нутрициолога.
      </p>
    </div>

    <RecipeForm
      onSubmit={async (data, image) => {
        const formData = new FormData();

        formData.append('recipe', JSON.stringify(data));

        if (image) {
          formData.append('image', image);
        }

        await api('/recipes', {
          method: 'POST',
          body: formData
        });

        setNotice('Рецепт отправлен на модерацию');

        const d = await api('/my/recipes');
        setMyRecipes(d.recipes);
        go('account');
      }}
    />
  </main>
)}
 {page==='about'&&<main className="page-shell about-page"><div className="page-title"><div className="eyebrow">О ПРОЕКТЕ SWEETBALANCE</div><h1>О нас — с заботой<br/><em>о балансе</em></h1><p>Мы собираем рецепты домашних десертов с понятным составом и пищевой информацией.</p></div><section className="about-intro"><div><h2>Сладкое — это не запрет, а осознанный выбор</h2><p>SweetBalance помогает находить идеи для домашней кухни, изучать ингредиенты и сравнивать пищевую ценность блюд. Пользовательские рецепты проходят проверку перед публикацией.</p></div><div className="about-values"><article><b>01</b><h3>Понятный состав</h3><p>Ингредиенты и их количество указаны в каждом рецепте.</p></article><article><b>02</b><h3>Прозрачная информация</h3><p>КБЖУ, ГИ и ХЕ представлены как ориентировочные показатели.</p></article><article><b>03</b><h3>Сообщество</h3><p>Пользователи делятся рецептами, оценками и впечатлениями.</p></article></div></section><div className="disclaimer"><ShieldCheck/><p>SweetBalance не является медицинским сервисом. Пищевая информация носит справочный характер и не заменяет рекомендации врача или диетолога.</p></div></main>}
 {page==='edit'&&selected&&<main className="page-shell"><button className="back-link" onClick={()=>setPage('recipe')}><ArrowLeft size={17}/> К рецепту</button><div className="page-title"><div className="eyebrow">ДОРАБОТКА</div><h1>Исправить <em>рецепт</em></h1><p>После повторной отправки рецепт снова поступит нутрициологу на проверку.</p></div><RecipeForm initialRecipe={selected} onSubmit={async(data,image)=>{const fd=new FormData();fd.append('recipe',JSON.stringify(data));if(image)fd.append('image',image);await api(`/my/recipes/${selected.recipe_id}`,{method:'PUT',body:fd});const list=await api('/my/recipes');setMyRecipes(list.recipes);setNotice('Рецепт отправлен на повторную проверку');go('account')}}/></main>}
 {page==='moderation'&&<main className="page-shell"><div className="page-title"><div className="eyebrow">РАБОЧЕЕ МЕСТО СПЕЦИАЛИСТА</div><h1>Проверка <em>рецептов</em></h1><p>Проверьте полноту состава, инструкции и пищевой информации перед публикацией.</p></div><div className="moderation-list">{moderation.length?moderation.map(r=><ModerationCard key={r.recipe_id} recipe={r} onDecision={moderate}/>):<div className="empty-state"><span>✨</span><h3>Новых рецептов нет</h3><p>Все отправленные рецепты проверены.</p></div>}</div></main>}
 {page!=='home'&&<Footer go={go}/>}
 {authOpen&&<div className="modal-backdrop" onClick={()=>setAuthOpen(false)}><div className="auth-modal" onClick={e=>e.stopPropagation()}><button className="modal-close" onClick={()=>setAuthOpen(false)}><X/></button><div className="brand modal-brand"><span className="brand-mark"><Leaf size={18}/></span><span>sweet<span>balance</span></span></div><h2>{authMode==='login'?'С возвращением!':'Создать аккаунт'}</h2><p>{authMode==='login'?'Войдите, чтобы оценивать и добавлять рецепты.':'Присоединяйтесь к сообществу любителей домашних десертов.'}</p><form onSubmit={signIn}>{authMode==='register'&&<label>Ваше имя<input name="name" placeholder="Как к вам обращаться" required/></label>}<label>Email<input name="email" type="email" placeholder="name@example.com" required/></label><label>Пароль<input name="password" type="password" minLength="8" placeholder="Не менее 8 символов" required/></label>{formError&&<div className="form-error">{formError}</div>}<button className="primary-btn full" type="submit">{authMode==='login'?'Войти':'Зарегистрироваться'} <ArrowRight size={17}/></button></form><div className="switch-auth">{authMode==='login'?'Впервые здесь?':'Уже есть аккаунт?'} <button onClick={()=>{setAuthMode(authMode==='login'?'register':'login');setFormError('')}}>{authMode==='login'?'Создать аккаунт':'Войти'}</button></div><div className="modal-lock"><LockKeyhole size={13}/> Пароль хранится в защищённом виде</div></div></div>}
 {notice&&<div className="toast"><Check size={17}/>{notice}<button onClick={()=>setNotice('')}><X size={15}/></button></div>}
 </>;
}

function Avatar({user}){const val=user?.avatar_path||'';if(val.startsWith('/uploads/'))return <img className="user-avatar" src={imageUrl(val)} alt={user?.name||'Аватар'}/>;const presets={'preset:🌿':'🌿','preset:🍓':'🍓','preset:🍋':'🍋','preset:🫐':'🫐','preset:🥑':'🥑','preset:🌸':'🌸'};return <span className="user-avatar preset-avatar-view">{presets[val]||user?.name?.[0]?.toUpperCase()||'П'}</span>}
function ProfileSettings({user,onSave,onPassword}){const [name,setName]=useState(user?.name||'');const [email,setEmail]=useState(user?.email||'');const [diabetesType,setDiabetesType]=useState(user?.diabetes_type||'');const [currentPassword,setCurrentPassword]=useState('');const [newPassword,setNewPassword]=useState('');return <div className="profile-settings"><form onSubmit={e=>{e.preventDefault();onSave({name,email,diabetesType:diabetesType||null})}}><label>Имя<input value={name} onChange={e=>setName(e.target.value)} required/></label><label>Email<input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>Тип диабета (необязательно)<select value={diabetesType} onChange={e=>setDiabetesType(e.target.value)}><option value="">Не указывать</option><option value="type1">1 тип</option><option value="type2">2 тип</option><option value="gestational">Гестационный</option></select></label><button className="primary-btn">Сохранить профиль</button></form><form onSubmit={e=>{e.preventDefault();onPassword({currentPassword,newPassword});setCurrentPassword('');setNewPassword('')}}><h3>Изменить пароль</h3><label>Текущий пароль<input type="password" value={currentPassword} onChange={e=>setCurrentPassword(e.target.value)} required/></label><label>Новый пароль<input type="password" minLength="8" value={newPassword} onChange={e=>setNewPassword(e.target.value)} required/></label><button className="secondary-btn">Обновить пароль</button></form></div>}
function RecipeCard({ recipe: r, onClick }) {
  return (
    <button className="recipe-card" onClick={onClick}>
      <div className="card-image">
        <img
          src={imageUrl(r.image_path)}
          alt={r.title}
        />
        <span>{r.category}</span>
        <span className="card-time">
          <Clock3 size={13} />
          {r.prep_minutes} мин
        </span>
      </div>

      <div className="card-body">
        <h3>{r.title}</h3>
        <p>{r.description}</p>

        <div className="card-bottom">
          <span>
            <Star size={14} fill="currentColor" />
            {Number(r.average_rating).toFixed(1)}
          </span>
          <b>
            Открыть рецепт <ArrowUpRight size={15} />
          </b>
        </div>
      </div>
    </button>
  );
}
function Nutrient({label,value,unit}){return <div className="nutrient"><small>{label}</small><b>{value}<i>{unit}</i></b></div>}
function Status({status}){const m={pending:['На проверке','yellow'],approved:['Опубликован','green'],rework:['На доработке','orange']};return <span className={`status ${m[status]?.[1]}`}>{m[status]?.[0]||status}</span>}

function RecipeForm({ onSubmit, initialRecipe = null }) {
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(initialRecipe?.image_path ? imageUrl(initialRecipe.image_path) : '');
  const [ingredients, setIngredients] = useState(initialRecipe?.ingredients?.length ? initialRecipe.ingredients.map(x=>({name:x.name,quantity:x.quantity,unit:x.unit})) : [{ name: '', quantity: '', unit: 'г' }]);
  const [steps, setSteps] = useState(initialRecipe?.instructions?.length ? [...initialRecipe.instructions] : ['']);
  const [diabetesTypes, setDiabetesTypes] = useState(initialRecipe?.diabetes_types || []);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const addIngredient = () => {
    setIngredients([...ingredients, { name: '', quantity: '', unit: 'г' }]);
  };

  const update = (i, k, v) => {
    setIngredients(ingredients.map((x, n) =>
      n === i ? { ...x, [k]: v } : x
    ));
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];

    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];

    if (!allowedTypes.includes(file.type)) {
      setError('Выберите фотографию в формате JPG, PNG или WebP');
      e.target.value = '';
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Размер фотографии не должен превышать 5 МБ');
      e.target.value = '';
      return;
    }

    setError('');
    setImage(file);
    setPreview(URL.createObjectURL(file));
  };

  const removeImage = () => {
    if (preview) URL.revokeObjectURL(preview);
    setImage(null);
    setPreview('');
  };

  return (
    <form
      className="recipe-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!diabetesTypes.length) { setError('Выберите хотя бы один подходящий тип диабета'); return; }
        setBusy(true);
        setError('');

        const f = new FormData(e.currentTarget);
        const d = Object.fromEntries(f);

        const data = {
          ...d,
          prepMinutes: Number(d.prepMinutes),
          servings: Number(d.servings),
          ingredients,
          diabetesTypes,
          instructions: steps.filter(x => x.trim())
        };

        try {
          await onSubmit(data, image);
        } catch (err) {
          setError(err.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="form-section">
        <h2>Основная информация</h2>

        <div className="form-grid">
          <label className="wide">
            Название рецепта
            <input
              name="title"
              defaultValue={initialRecipe?.title ?? undefined}
              placeholder="Например, творожный чизкейк"
              required
              maxLength="180"
            />
          </label>

          <label className="wide">
            Краткое описание
            <textarea
              name="description"
              defaultValue={initialRecipe?.description || ''}
              placeholder="Чем интересен ваш рецепт?"
              required
            />
          </label>

          <label>
            Категория
            <select name="category" defaultValue={initialRecipe?.category || 'Выпечка'}>
              <option>Выпечка</option>
              <option>Чизкейки</option>
              <option>Печенье</option>
              <option>Десерты</option>
              <option>Пудинги</option>
              <option>Пироги</option>
              <option>Конфеты</option>
              <option>Запеканки</option>
            </select>
          </label>

          <label>
            Время приготовления, мин
            <input name="prepMinutes" type="number" min="1" defaultValue={initialRecipe?.prep_minutes ?? 30} required />
          </label>

          <label>
            Количество порций
            <input name="servings" type="number" min="1" defaultValue={initialRecipe?.servings ?? 4} required />
          </label>

          <label>
            Калории на порцию, ккал
            <input name="calories" type="number" min="0" step="0.1" defaultValue={initialRecipe?.calories ?? 0} />
          </label>

          <label>
            Белки, г
            <input name="protein" type="number" min="0" step="0.1" defaultValue={initialRecipe?.protein ?? 0} />
          </label>

          <label>
            Жиры, г
            <input name="fat" type="number" min="0" step="0.1" defaultValue={initialRecipe?.fat ?? 0} />
          </label>

          <label>
            Углеводы, г
            <input name="carbs" type="number" min="0" step="0.1" defaultValue={initialRecipe?.carbs ?? 0} />
          </label>

          <label>
            Гликемический индекс
            <input name="gi" type="number" min="0" step="0.1" defaultValue={initialRecipe?.gi ?? ''} placeholder="Необязательно" />
          </label>

          <label>
            Хлебные единицы
            <input name="xe" type="number" min="0" step="0.01" defaultValue={initialRecipe?.xe ?? ''} placeholder="Необязательно" />
          </label>
        </div>
      </div>

      <div className="form-section">
        <h2>Для каких типов диабета подходит рецепт?</h2>
        <div className="type-checkboxes">{Object.entries(typeLabels).map(([key,label])=><label key={key}><input type="checkbox" checked={diabetesTypes.includes(key)} onChange={e=>setDiabetesTypes(prev=>e.target.checked?[...prev,key]:prev.filter(x=>x!==key))}/>{label}</label>)}</div>
        <small>Выберите подходящие варианты. Если сомневаетесь, не отмечайте тип без консультации специалиста.</small>
      </div>

      <div className="form-section">
        <h2>Фотография рецепта</h2>

        <label className="image-upload">
          <span>Выберите фотографию блюда (JPG, PNG или WebP, до 5 МБ)</span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleImageChange}
          />
        </label>

        {preview && (
          <div className="image-preview">
            <img src={preview} alt="Предварительный просмотр рецепта" />
            <button
              type="button"
              className="remove-row"
              onClick={removeImage}
            >
              <X size={16} />
              Удалить фото
            </button>
          </div>
        )}
      </div>

      <div className="form-section">
        <div className="panel-title">
          <h2>Ингредиенты</h2>
          <button type="button" className="small-add" onClick={addIngredient}>
            <Plus size={15} /> Добавить
          </button>
        </div>

        {ingredients.map((x, i) => (
          <div className="ingredient-input" key={i}>
            <input
              aria-label="Название ингредиента"
              placeholder="Название продукта"
              value={x.name}
              onChange={e => update(i, 'name', e.target.value)}
              required
            />

            <input
              aria-label="Количество"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="Кол-во"
              value={x.quantity}
              onChange={e => update(i, 'quantity', e.target.value)}
              required
            />

            <select
              aria-label="Единица измерения"
              value={x.unit}
              onChange={e => update(i, 'unit', e.target.value)}
            >
              <option>г</option>
              <option>мл</option>
              <option>шт.</option>
              <option>ч. л.</option>
              <option>ст. л.</option>
            </select>

            {ingredients.length > 1 && (
              <button
                type="button"
                className="remove-row"
                onClick={() => setIngredients(ingredients.filter((_, n) => n !== i))}
              >
                <X size={16} />
              </button>
            )}
          </div>
        ))}
      </div>

      <div className="form-section">
        <div className="panel-title">
          <h2>Приготовление</h2>
          <button
            type="button"
            className="small-add"
            onClick={() => setSteps([...steps, ''])}
          >
            <Plus size={15} /> Добавить шаг
          </button>
        </div>

        {steps.map((s, i) => (
          <div className="step-input" key={i}>
            <span>{String(i + 1).padStart(2, '0')}</span>
            <textarea
              placeholder="Опишите действие..."
              value={s}
              onChange={e => setSteps(steps.map((x, n) => n === i ? e.target.value : x))}
              required
            />

            {steps.length > 1 && (
              <button
                type="button"
                className="remove-row"
                onClick={() => setSteps(steps.filter((_, n) => n !== i))}
              >
                <X size={16} />
              </button>
            )}
          </div>
        ))}
      </div>

      {error && <div className="form-error">{error}</div>}

      <div className="form-foot">
        <p>
          После отправки рецепт получит статус «На проверке» и станет
          доступен после одобрения нутрициологом.
        </p>

        <button className="primary-btn" disabled={busy}>
          {busy ? 'Отправляем...' : initialRecipe ? 'Сохранить и отправить повторно' : 'Отправить на проверку'}
          <Send size={16} />
        </button>
      </div>
    </form>
  );
}

function ModerationCard({ recipe: r, onDecision }) {
  const [note, setNote] = useState('');
  const [diabetesTypes, setDiabetesTypes] = useState(r.diabetes_types || []);

  return (
    <article className="moderation-card">
      <div className="moderation-top">
        <div>
          <span className="status yellow">На проверке</span>
          <small>
            {r.author_name || 'Автор'} · {new Date(r.created_at).toLocaleDateString('ru-RU')}
          </small>
        </div>

        <h2>{r.title}</h2>
        <p>{r.description}</p>
      </div>

      <div className="moderation-image">
        <img
          src={imageUrl(r.image_path)}
          alt={`Фотография рецепта: ${r.title}`}
        />
      </div>

      <div className="moderation-grid">
        <div>
          <b>Состав</b>
          <ul>
            {r.ingredients.map((x, i) => (
              <li key={i}>
                {x.name} — {x.quantity} {x.unit}
              </li>
            ))}
          </ul>
        </div>

        <div>
          <b>Пищевая информация на порцию</b>
          <p>
            {r.calories} ккал · Б {r.protein} г · Ж {r.fat} г · У {r.carbs} г
          </p>
          <p>ГИ: {r.gi ?? '—'} · ХЕ: {r.xe ?? '—'}</p>

          <b>Приготовление</b>
          <ol>
            {r.instructions.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </div>
      </div>

      <div className="moderation-type-edit"><b>Подходящие типы диабета — проверьте перед публикацией</b>{Object.entries(typeLabels).map(([key,label])=><label key={key}><input type="checkbox" checked={diabetesTypes.includes(key)} onChange={e=>setDiabetesTypes(prev=>e.target.checked?[...prev,key]:prev.filter(x=>x!==key))}/>{label}</label>)}</div>
      <div className="moderation-actions">
        <input
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="Комментарий автору при возврате на доработку"
        />

        <button
          className="secondary-btn"
          onClick={() => onDecision(r.recipe_id, 'rework', note, diabetesTypes)}
        >
          Вернуть
        </button>

        <button
          className="primary-btn"
          onClick={() => onDecision(r.recipe_id, 'approved', '', diabetesTypes)}
        >
          Одобрить <Check size={16} />
        </button>
      </div>
    </article>
  );
}
function plural(n,a,b,c){const x=n%10,y=n%100;return x===1&&y!==11?a:x>=2&&x<=4&&(y<12||y>14)?b:c}
function Footer({go}){return <footer className="footer"><div className="footer-main"><div className="brand footer-brand"><span className="brand-mark"><Leaf size={18}/></span><span>sweet<span>balance</span></span></div><p>Рецепты, в которых есть место<br/>и вкусу, и осознанности.</p><div className="footer-social"><span>Создано с заботой о вас</span><Sparkles size={16}/></div></div><div className="footer-links"><b>Навигация</b><button onClick={()=>go('home')}>Главная</button><button onClick={()=>go('catalog')}>Каталог рецептов</button><button onClick={()=>go('about')}>О проекте</button></div><div className="footer-links"><b>Информация</b><span>Пищевая ценность — ориентировочная</span><span>Рецепты не заменяют консультацию</span><span>Пользовательский контент проходит проверку</span></div><div className="footer-bottom"><span>© 2026 SweetBalance. Учебный MVP.</span><span>Вкусно. Понятно. Осознанно.</span></div></footer>}

createRoot(document.getElementById('root')).render(<App/>);
