import * as articleService from '../services/article.service.js';
import * as blogService from '../services/blog.service.js';
import * as memberService from '../services/member.service.js';

function meta(title, description) {
  return { title, description };
}

export async function homePage(req, res, next) {
  try {
    const [articles, blogs] = await Promise.all([
      articleService.listPublic({ page: 1, limit: 6 }),
      blogService.listPublic({ page: 1, limit: 6 })
    ]);
    return res.render('pages/home', {
      title: 'Africa Aware',
      meta: meta('Africa Aware', 'Community-driven content platform'),
      articles: articles.articles,
      blogs: blogs.blogs
    });
  } catch (error) {
    return next(error);
  }
}

export async function articlePage(req, res, next) {
  try {
    const article = await articleService.getPublishedBySlug(req.params.slug);
    return res.render('pages/article', {
      title: article.title,
      meta: meta(article.title, article.shortDescription || article.title),
      article
    });
  } catch (error) {
    return next(error);
  }
}

export async function blogPage(req, res, next) {
  try {
    const blog = await blogService.getPublishedBySlug(req.params.slug);
    const related = await blogService.getRelated(blog);
    return res.render('pages/blog', {
      title: blog.title,
      meta: meta(blog.title, blog.description || blog.title),
      blog,
      related
    });
  } catch (error) {
    return next(error);
  }
}

export async function profilePage(req, res, next) {
  try {
    const profile = await memberService.getPublicByUsername(req.params.username);
    const articles = await articleService.listPublic({ page: 1, limit: 10, authorId: profile.id });
    return res.render('pages/profile', {
      title: profile.displayName || profile.username,
      meta: meta(profile.displayName || profile.username, profile.bio || 'Public author profile'),
      profile,
      articles: articles.articles
    });
  } catch (error) {
    return next(error);
  }
}
