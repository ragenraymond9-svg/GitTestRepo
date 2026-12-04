import { Router } from 'express';
import { homePage, articlePage, blogPage, profilePage } from '../controllers/ssr.controller.js';

const router = Router();

router.get('/', homePage);
router.get('/articles/:slug', articlePage);
router.get('/blogs/:slug', blogPage);
router.get('/members/username/:username', profilePage);

export { router as ssrRouter };
