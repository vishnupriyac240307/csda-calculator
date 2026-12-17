const appModule = require('../server/dist/app.js');
const app = appModule.default || appModule;
const { connectDB } = require('../server/dist/config/db.js');
const { seedAdminUser } = require('../server/dist/config/seedAdmin.js');

let isAdminSeeded = false;

module.exports = async (req, res) => {
  try {
    if (!process.env.MONGO_URI && process.env.NODE_ENV === 'production') {
      return res.status(500).json({
        success: false,
        message: 'MONGO_URI environment variable is missing. Please add MONGO_URI in Vercel Project Settings -> Environment Variables and redeploy.'
      });
    }

    await connectDB();

    if (!isAdminSeeded) {
      await seedAdminUser();
      isAdminSeeded = true;
    }
  } catch (err) {
    console.error('Failed to connect to MongoDB in serverless function:', err);
    return res.status(503).json({
      success: false,
      message: 'Database connection failed. Please ensure MONGO_URI is set correctly and MongoDB Atlas Network Access allows 0.0.0.0/0.'
    });
  }

  return app(req, res);
};
