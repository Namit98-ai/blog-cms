require('dotenv').config();
const express = require('express');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { marked } = require('marked');
const slugify = require('slugify');
const path = require('path');
const connectDB = require('./lib/db');
const { User, Post } = require('./lib/models');

const app = express();
const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || 'blog_cms_secret';

app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const CATEGORIES = ['General','Tutorial','Technology','Lifestyle','News'];

// Seed admin
async function seedAdmin() {
  await connectDB();
  const exists = await User.findOne({ role: 'admin' });
  if (!exists) {
    await User.create({ name: 'Admin', email: 'admin@blog.com', password: bcrypt.hashSync('admin123', 10), role: 'admin' });
    const admin = await User.findOne({ role: 'admin' });
    await Post.create([
      { title: 'Welcome to Blog CMS', slug: 'welcome-to-blog-cms', content: '# Welcome!\nThis is your first blog post. Edit or delete it from the admin panel.', excerpt: 'Welcome to Blog CMS!', category: 'General', tags: ['welcome'], status: 'published', authorId: admin._id, authorName: 'Admin' },
      { title: 'Getting Started with Markdown', slug: 'getting-started-with-markdown', content: '# Markdown Guide\nUse **bold**, *italic*, `code` and more.\n\n## Code Block\n```js\nconsole.log("Hello Nepal!");\n```', excerpt: 'Learn Markdown syntax.', category: 'Tutorial', tags: ['markdown','writing'], status: 'published', authorId: admin._id, authorName: 'Admin' },
    ]);
    console.log('✅ Blog CMS seeded');
  }
}
seedAdmin().catch(console.error);

// Auth middleware
function auth(req, res, next) {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try { req.user = jwt.verify(token, JWT_SECRET); next(); }
  catch { res.status(401).json({ error: 'Invalid token' }); }
}
function adminAuth(req, res, next) {
  auth(req, res, () => req.user.role === 'admin' ? next() : res.status(403).json({ error: 'Admin only' }));
}

// AUTH
app.post('/api/auth/login', async (req, res) => {
  try {
    await connectDB();
    const { email, password } = req.body;
    const user = await User.findOne({ email });
    if (!user || !bcrypt.compareSync(password, user.password)) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign({ id: user._id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    await connectDB();
    const { name, email, password } = req.body;
    if (!name || !email || !password) return res.status(400).json({ error: 'All fields required' });
    if (await User.findOne({ email })) return res.status(409).json({ error: 'Email already registered' });
    const user = await User.create({ name, email, password: bcrypt.hashSync(password, 10) });
    const token = jwt.sign({ id: user._id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
    res.json({ token, user: { id: user._id, name: user.name, email: user.email, role: user.role } });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/auth/me', auth, async (req, res) => {
  try {
    await connectDB();
    const user = await User.findById(req.user.id).select('-password');
    res.json({ id: user._id, name: user.name, email: user.email, role: user.role });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// PUBLIC POSTS
app.get('/api/posts', async (req, res) => {
  try {
    await connectDB();
    const { category, tag, search, page = 1, limit = 6 } = req.query;
    const q = { status: 'published' };
    if (category) q.category = category;
    if (tag) q.tags = tag;
    if (search) q.$or = [{ title: new RegExp(search, 'i') }, { content: new RegExp(search, 'i') }];
    const total = await Post.countDocuments(q);
    const posts = await Post.find(q).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(Number(limit));
    res.json({ posts, total, pages: Math.ceil(total / limit), page: Number(page) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/posts/:slug', async (req, res) => {
  try {
    await connectDB();
    const post = await Post.findOne({ slug: req.params.slug, status: 'published' });
    if (!post) return res.status(404).json({ error: 'Post not found' });
    post.views++;
    await post.save();
    res.json({ ...post.toObject(), html: marked(post.content) });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/categories', (req, res) => res.json(CATEGORIES));

app.get('/api/tags', async (req, res) => {
  try {
    await connectDB();
    const posts = await Post.find({ status: 'published' }, 'tags');
    const tags = [...new Set(posts.flatMap(p => p.tags))];
    res.json(tags);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

// ADMIN POSTS
app.get('/api/admin/posts', adminAuth, async (req, res) => {
  try {
    await connectDB();
    const posts = await Post.find().sort({ createdAt: -1 });
    res.json(posts);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/posts', adminAuth, async (req, res) => {
  try {
    await connectDB();
    const { title, content, excerpt, category, tags, status } = req.body;
    if (!title || !content) return res.status(400).json({ error: 'Title and content required' });
    const slug = slugify(title, { lower: true, strict: true }) + '-' + Date.now();
    const post = await Post.create({ title, slug, content, excerpt: excerpt || content.replace(/[#*`]/g, '').slice(0, 120) + '...', category: category || 'General', tags: tags || [], status: status || 'draft', authorId: req.user.id, authorName: req.user.name });
    res.json(post);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.put('/api/admin/posts/:id', adminAuth, async (req, res) => {
  try {
    await connectDB();
    const post = await Post.findByIdAndUpdate(req.params.id, req.body, { new: true });
    if (!post) return res.status(404).json({ error: 'Not found' });
    res.json(post);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/admin/posts/:id', adminAuth, async (req, res) => {
  try {
    await connectDB();
    await Post.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/admin/stats', adminAuth, async (req, res) => {
  try {
    await connectDB();
    const [totalPosts, published, drafts, totalUsers] = await Promise.all([Post.countDocuments(), Post.countDocuments({ status: 'published' }), Post.countDocuments({ status: 'draft' }), User.countDocuments()]);
    const totalViews = (await Post.aggregate([{ $group: { _id: null, v: { $sum: '$views' } } }]))[0]?.v || 0;
    const recentPosts = await Post.find().sort({ createdAt: -1 }).limit(5);
    res.json({ totalPosts, published, drafts, totalUsers, totalViews, categories: CATEGORIES.length, recentPosts });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.get('/api/admin/users', adminAuth, async (req, res) => {
  try {
    await connectDB();
    const users = await User.find().select('-password').sort({ createdAt: -1 });
    res.json(users);
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.delete('/api/admin/users/:id', adminAuth, async (req, res) => {
  try {
    await connectDB();
    await User.findByIdAndDelete(req.params.id);
    res.json({ message: 'Deleted' });
  } catch (e) { res.status(500).json({ error: e.message }); }
});

app.post('/api/admin/categories', adminAuth, (req, res) => {
  const { name } = req.body;
  if (!name || CATEGORIES.includes(name)) return res.status(400).json({ error: 'Invalid or duplicate' });
  CATEGORIES.push(name);
  res.json(CATEGORIES);
});

app.get('/admin*', (req, res) => res.sendFile(path.join(__dirname, 'public/admin/index.html')));
app.get('*', (req, res) => res.sendFile(path.join(__dirname, 'public/user/index.html')));

app.listen(PORT, () => console.log(`📝 Blog CMS running at http://localhost:${PORT}`));
module.exports = app;
