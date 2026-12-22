import dns from 'node:dns';
import mongoose from 'mongoose';
import config from './index.js';

const options = { serverSelectionTimeoutMS: 10000 };

// Адреса mongodb+srv:// потребує DNS-запиту типу SRV. Деякі провайдери та роутери
// не відповідають на такі запити (помилка querySrv ECONNREFUSED). У такому разі
// повторюємо підключення через публічні DNS-сервери Google і Cloudflare.
async function connectWithDnsFallback(uri) {
  try {
    await mongoose.connect(uri, options);
  } catch (err) {
    const srvFailed = uri.startsWith('mongodb+srv://') && /querySrv|ENOTFOUND|ECONNREFUSED|ETIMEOUT/.test(err.message);
    if (!srvFailed) throw err;
    console.warn('Системний DNS не знайшов сервер MongoDB Atlas, пробуємо публічні DNS 8.8.8.8 і 1.1.1.1');
    dns.setServers(['8.8.8.8', '1.1.1.1']);
    await mongoose.connect(uri, options);
  }
}

export async function connectDB(uri = config.mongoUri) {
  mongoose.set('strictQuery', true);
  await connectWithDnsFallback(uri);
  // Індекси (зокрема унікальний індекс місць) потрібні для захисту від подвійного продажу
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
  console.log(`MongoDB підключено: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
}
