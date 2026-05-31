# 📝 Blog CMS v2 — MongoDB + Vercel Ready

Full-featured Blog CMS with Admin Panel and User Blog. Markdown editor, JWT auth, categories, tags, click tracking.

![Status](https://img.shields.io/badge/status-working-brightgreen) ![Vercel](https://img.shields.io/badge/deploy-Vercel-black) ![MongoDB](https://img.shields.io/badge/database-MongoDB-green)

## ✨ Features
- **User Blog** — browse, search, filter, read posts
- **Admin Panel** — create/edit/delete posts, manage users & categories
- Markdown editor with tag chips
- JWT authentication (login/register)
- Persistent MongoDB storage
- Vercel one-click deploy

## 🚀 Run Locally
```bash
git clone https://github.com/Namit98-ai/blog-cms.git
cd blog-cms && npm install
cp .env.example .env
npm start
# Blog: http://localhost:4000
# Admin: http://localhost:4000/admin  (admin@blog.com / admin123)
```

## ☁️ Deploy to Vercel
1. Push to GitHub → Import on vercel.com
2. Add env vars: `MONGODB_URI`, `JWT_SECRET`
3. Deploy ✅

## ⚙️ Environment Variables
| Variable | Description |
|----------|-------------|
| `MONGODB_URI` | MongoDB Atlas connection string |
| `JWT_SECRET` | Secret for JWT signing |

## 🔑 Default Admin
Email: `admin@blog.com` · Password: `admin123`

## 🛠️ Stack
Node.js · Express · MongoDB · Mongoose · JWT · bcryptjs · marked · Vercel
