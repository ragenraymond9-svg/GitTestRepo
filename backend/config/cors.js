import { environment } from './environment.js';

export const corsOptions = {
  origin(origin, callback) {
    if (!origin || environment.corsOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Origin not allowed by CORS policy'));
  },
  credentials: true,
  optionsSuccessStatus: 200
};
