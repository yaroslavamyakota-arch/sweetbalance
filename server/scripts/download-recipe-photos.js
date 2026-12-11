import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { dirname, resolve, join } from 'node:path';
import { mkdir, writeFile, rename, unlink } from 'node:fs/promises';
import { Pool } from 'pg';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '../..');
const outputDir = resolve(root, 'client/public/images/recipes');
const envPath = resolve(root, '.env');

// All sources below are real photographs listed as free-to-use on Pexels.
// A few recipes use a close visual equivalent (e.g. chocolate mousse for avocado mousse).
const photos = [
  { slug: 'recipe-01', title: 'Чизкейк с ягодами без выпечки', id: 19202785, photographer: 'Nano Erdozain', page: 'https://www.pexels.com/photo/close-up-of-a-slice-of-cheesecake-with-jelly-and-fruit-on-top-19202785/' },
  { slug: 'recipe-02', title: 'Шоколадные маффины с кабачком', id: 36522228, photographer: 'Melike', page: 'https://www.pexels.com/photo/delicious-chocolate-chip-muffins-freshly-baked-36522228/' },
  { slug: 'recipe-03', title: 'Творожное суфле с ванилью', id: 6732303, photographer: 'Asya Vlasova', page: 'https://www.pexels.com/photo/curd-souffle-in-white-ramekin-6732303/' },
  { slug: 'recipe-04', title: 'Миндальное печенье', id: 33756109, photographer: 'Ashwin Kumar', page: 'https://www.pexels.com/photo/delicious-almond-cookies-on-stylish-plate-33756109/' },
  { slug: 'recipe-05', title: 'Яблочный крамбл с корицей', id: 9266852, photographer: 'Valeria Boltneva', page: 'https://www.pexels.com/photo/closeup-of-an-apple-crumble-on-a-plate-9266852/' },
  { slug: 'recipe-06', title: 'Панна-котта на йогурте', id: 11512101, photographer: 'Samed Bayrak', page: 'https://www.pexels.com/photo/close-up-photograph-of-a-panna-cotta-in-a-glass-11512101/' },
  { slug: 'recipe-07', title: 'Морковный кекс с грецким орехом', id: 6133476, photographer: 'Regina Ferraz', page: 'https://www.pexels.com/photo/close-up-photo-of-homemade-carrot-cake-6133476/' },
  { slug: 'recipe-08', title: 'Шоколадный мусс из авокадо', id: 6261274, photographer: 'Eva Bronzini', page: 'https://www.pexels.com/photo/chocolate-mousse-in-tall-glass-6261274/' },
  { slug: 'recipe-09', title: 'Лимонный тарт с миндальной основой', id: 6606003, photographer: 'Geraud Pfeiffer', page: 'https://www.pexels.com/photo/tart-with-meringue-on-plates-near-lemons-on-table-6606003/' },
  { slug: 'recipe-10', title: 'Запеканка с грушей', id: 8024004, photographer: 'Mateusz Feliksik', page: 'https://www.pexels.com/photo/baked-pear-on-a-glass-container-8024004/' },
  { slug: 'recipe-11', title: 'Кокосовые конфеты с какао', id: 5150163, photographer: 'Roman Odintsov', page: 'https://www.pexels.com/photo/chocolate-balls-coated-with-cocoa-powder-and-coconut-5150163/' },
  { slug: 'recipe-12', title: 'Банановый хлеб с орехами', id: 4114145, photographer: 'alleksana', page: 'https://www.pexels.com/photo/banana-bread-and-bananas-on-white-cloth-4114145/' },
  { slug: 'recipe-13', title: 'Клубничное мороженое из йогурта', id: 6534445, photographer: 'Roman Odintsov', page: 'https://www.pexels.com/photo/close-up-of-ice-cream-with-strawberries-6534445/' },
  { slug: 'recipe-14', title: 'Овсяное печенье с семенами', id: 7138904, photographer: 'Julia Filirovska', page: 'https://www.pexels.com/photo/delicious-cookies-with-sesame-seeds-and-almonds-7138904/' },
  { slug: 'recipe-15', title: 'Творожные пончики в духовке', id: 34085124, photographer: 'Clément Proust', page: 'https://www.pexels.com/photo/freshly-baked-donuts-on-tray-in-bakery-34085124/' },
  { slug: 'recipe-16', title: 'Малиновый чиа-пудинг', id: 6896515, photographer: 'Eiliv Aceron', page: 'https://www.pexels.com/photo/raspberry-juice-with-chia-seeds-on-a-clear-glass-6896515/' },
  { slug: 'recipe-17', title: 'Гречневые вафли с творогом', id: 7245471, photographer: 'Olga Lioncat', page: 'https://www.pexels.com/photo/delicious-sweet-waffles-on-plate-7245471/' },
  { slug: 'recipe-18', title: 'Какао-кекс в кружке', id: 9988830, photographer: 'Sena', page: 'https://www.pexels.com/photo/brown-cake-on-blue-and-white-floral-cup-9988830/' },
  { slug: 'recipe-19', title: 'Абрикосовый творожный пирог', id: 2035731, photographer: 'Cats Coming', page: 'https://www.pexels.com/photo/baked-pie-on-ceramic-plate-2035731/' },
  { slug: 'recipe-20', title: 'Шоколадные трюфели с фундуком', id: 30910195, photographer: 'Electra Studio', page: 'https://www.pexels.com/photo/delicious-hazelnut-chocolate-truffle-bites-30910195/' },
  { slug: 'recipe-21', title: 'Тыквенный чизкейк', id: 5662097, photographer: 'Katrin Bolovtsova', page: 'https://www.pexels.com/photo/a-close-up-shot-of-a-pumpkin-pie-5662097/' },
  { slug: 'recipe-22', title: 'Черничный йогуртовый десерт', id: 9888040, photographer: 'Karen Laårk Boshoff', page: 'https://www.pexels.com/photo/close-up-photo-of-a-dessert-9888040/' },
  { slug: 'recipe-23', title: 'Рисовый пудинг с корицей', id: 8053828, photographer: 'Hilal Bülbül', page: 'https://www.pexels.com/photo/bowls-of-baked-turkish-rice-pudding-with-powdered-hazelnuts-8053828/' },
  { slug: 'recipe-24', title: 'Грушевые маффины с имбирём', id: 4051592, photographer: 'alleksana', page: 'https://www.pexels.com/photo/close-up-photo-of-berry-muffin-4051592/' },
  { slug: 'recipe-25', title: 'Лимонное творожное печенье', id: 29611021, photographer: 'Nur Tok', page: 'https://www.pexels.com/photo/lemon-cookies-and-fresh-lemons-on-wooden-tray-29611021/' },
  { slug: 'recipe-26', title: 'Какао-пудинг с тофу', id: 14056735, photographer: 'Ioana Motoc', page: 'https://www.pexels.com/photo/ice-cream-in-glass-14056735/' },
  { slug: 'recipe-27', title: 'Сливовый пирог с овсяной крошкой', id: 40341861, photographer: 'Veronika Benz', page: 'https://www.pexels.com/photo/delicious-plum-crumble-cake-on-white-plate-40341861/' },
  { slug: 'recipe-28', title: 'Морковно-апельсиновые шарики', id: 4637456, photographer: 'Milan', page: 'https://www.pexels.com/photo/brown-energy-balls-on-plate-for-dessert-4637456/' }
];

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const downloaded = [];
const failed = [];

async function downloadPhoto(photo) {
  const url = `https://images.pexels.com/photos/${photo.id}/pexels-photo-${photo.id}.jpeg?auto=compress&cs=tinysrgb&w=1400`;
  const response = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 SweetBalance recipe gallery',
      'Referer': 'https://www.pexels.com/'
    },
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const type = response.headers.get('content-type') || '';
  if (!type.includes('image/')) throw new Error(`Получен не файл изображения (${type})`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (buffer.length < 15000) throw new Error('Файл слишком маленький или повреждён');
  const filename = `${photo.slug}.jpg`;
  const target = join(outputDir, filename);
  const temp = `${target}.part`;
  await writeFile(temp, buffer);
  await rename(temp, target);
  return `/images/recipes/${filename}`;
}

async function main() {
  if (!process.env.DATABASE_URL) throw new Error(`Не найдена DATABASE_URL. Проверь файл ${envPath}`);
  await mkdir(outputDir, { recursive: true });
  console.log(`Загрузка фотографий в ${outputDir}\n`);

  for (const photo of photos) {
    try {
      const imagePath = await downloadPhoto(photo);
      downloaded.push({ ...photo, imagePath });
      console.log(`✓ ${photo.slug}: ${photo.title}`);
    } catch (error) {
      failed.push({ ...photo, error: error.message });
      console.log(`✗ ${photo.slug}: ${error.message}`);
    }
    await sleep(700);
  }

  if (downloaded.length) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const photo of downloaded) {
        await client.query(
          `UPDATE recipe
             SET image_path = $1, updated_at = NOW()
           WHERE slug = $2
             AND author_id = (SELECT user_id FROM app_user WHERE email = 'nutritionist@sweetbalance.local')`,
          [photo.imagePath, photo.slug]
        );
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  const report = {
    license: 'Pexels License — free to use; review current terms at https://www.pexels.com/license/',
    downloadedAt: new Date().toISOString(),
    photos: downloaded.map(({ slug, title, photographer, page, imagePath }) => ({ slug, title, photographer, source: page, localPath: imagePath })),
    failed: failed.map(({ slug, title, error }) => ({ slug, title, error }))
  };
  await writeFile(join(outputDir, 'SOURCES.json'), JSON.stringify(report, null, 2), 'utf8');
  console.log(`\nГотово: скачано ${downloaded.length} из ${photos.length}.`);
  if (failed.length) console.log(`Не удалось скачать: ${failed.map(x => x.slug).join(', ')}`);
  console.log('Сведения об источниках сохранены в client/public/images/recipes/SOURCES.json');
}

main()
  .catch(error => {
    console.error('\nОшибка:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
