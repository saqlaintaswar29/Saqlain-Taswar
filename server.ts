import express from 'express';
import { createServer as createViteServer } from 'vite';
import path from 'path';
import db from './src/db/database';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import { authenticateToken, AuthenticatedRequest } from './src/auth';
import { WebSocketServer, WebSocket } from 'ws';

async function createServer() {
  const app = express();

  // Middleware to parse JSON bodies
  app.use(express.json());
  app.use(cookieParser());

  // API routes will go here
  app.post('/api/register', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required' });
    }

    const salt = bcrypt.genSaltSync(10);
    const password_hash = bcrypt.hashSync(password, salt);

    try {
      const stmt = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)');
      const info = stmt.run(username, password_hash);
      res.status(201).json({ message: 'User created successfully', userId: info.lastInsertRowid });
    } catch (error: any) {
      if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return res.status(409).json({ message: 'Username already exists' });
      }
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ message: 'Username and password are required' });
    }

    const stmt = db.prepare('SELECT * FROM users WHERE username = ?');
    const user = stmt.get(username) as any;

    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const isPasswordValid = bcrypt.compareSync(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const token = jwt.sign({ id: user.id, username: user.username }, process.env.JWT_SECRET || 'your-default-secret', { expiresIn: '1h' });

    res.cookie('token', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production' });
    res.json({ message: 'Logged in successfully', user: { id: user.id, username: user.username } });
  });

  app.get('/api/me', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user?.id;
    try {
      const stmt = db.prepare('SELECT id, username, display_name, avatar_url, bio FROM users WHERE id = ?');
      const user = stmt.get(userId);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
      res.json(user);
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.post('/api/posts', authenticateToken, (req: AuthenticatedRequest, res) => {
    const { content, privacy, activity_tag } = req.body;
    const user_id = req.user?.id;

    if (!content) {
      return res.status(400).json({ message: 'Content is required' });
    }

    try {
      const stmt = db.prepare('INSERT INTO posts (user_id, content, privacy, activity_tag) VALUES (?, ?, ?, ?)');
      const info = stmt.run(user_id, content, privacy, activity_tag);
      res.status(201).json({ message: 'Post created successfully', postId: info.lastInsertRowid });
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.get('/api/posts', (req, res) => {
    try {
      const stmt = db.prepare(`
        SELECT posts.*, users.username, users.avatar_url, COUNT(likes.id) as like_count
        FROM posts
        JOIN users ON posts.user_id = users.id
        LEFT JOIN likes ON posts.id = likes.post_id
        WHERE posts.privacy = 'public'
        GROUP BY posts.id
        ORDER BY posts.created_at DESC
      `);
      const posts = stmt.all();
      res.json(posts);
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.post('/api/posts/:postId/like', authenticateToken, (req: AuthenticatedRequest, res) => {
    const postId = parseInt(req.params.postId, 10);
    const userId = req.user?.id;

    try {
      const postOwnerStmt = db.prepare('SELECT user_id FROM posts WHERE id = ?');
      const postOwner = postOwnerStmt.get(postId) as any;
      if (postOwner.user_id !== userId) {
        const notificationStmt = db.prepare('INSERT INTO notifications (user_id, type, reference_id) VALUES (?, ?, ?)');
        notificationStmt.run(postOwner.user_id, 'like', postId);
      }
      const stmt = db.prepare('INSERT INTO likes (post_id, user_id) VALUES (?, ?)');
      stmt.run(postId, userId);
      res.status(201).json({ message: 'Post liked successfully' });
    } catch (error: any) {
      if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        // User has already liked this post, so we'll unlike it
        const stmt = db.prepare('DELETE FROM likes WHERE post_id = ? AND user_id = ?');
        stmt.run(postId, userId);
        return res.status(200).json({ message: 'Post unliked successfully' });
      }
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.post('/api/posts/:postId/comments', authenticateToken, (req: AuthenticatedRequest, res) => {
    const postId = parseInt(req.params.postId, 10);
    const userId = req.user?.id;
    const { content } = req.body;

    if (!content) {
      return res.status(400).json({ message: 'Content is required' });
    }

    try {
      const postOwnerStmt = db.prepare('SELECT user_id FROM posts WHERE id = ?');
      const postOwner = postOwnerStmt.get(postId) as any;
      if (postOwner.user_id !== userId) {
        const notificationStmt = db.prepare('INSERT INTO notifications (user_id, type, reference_id) VALUES (?, ?, ?)');
        notificationStmt.run(postOwner.user_id, 'comment', postId);
      }
      const stmt = db.prepare('INSERT INTO comments (post_id, user_id, content) VALUES (?, ?, ?)');
      const info = stmt.run(postId, userId, content);
      res.status(201).json({ message: 'Comment added successfully', commentId: info.lastInsertRowid });
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.get('/api/posts/:postId/comments', (req, res) => {
    const postId = parseInt(req.params.postId, 10);
    try {
      const stmt = db.prepare(`
        SELECT comments.*, users.username
        FROM comments
        JOIN users ON comments.user_id = users.id
        WHERE comments.post_id = ?
        ORDER BY comments.created_at ASC
      `);
      const comments = stmt.all(postId);
      res.json(comments);
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.get('/api/users/search', authenticateToken, (req: AuthenticatedRequest, res) => {
    const { username } = req.query;
    if (!username) {
      return res.status(400).json({ message: 'Username is required' });
    }

    try {
      const stmt = db.prepare('SELECT id, username FROM users WHERE username LIKE ?');
      const users = stmt.all(`${username}%`);
      res.json(users);
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.post('/api/friends/request', authenticateToken, (req: AuthenticatedRequest, res) => {
    const { receiverId } = req.body;
    const requesterId = req.user?.id;

    if (!receiverId) {
      return res.status(400).json({ message: 'Receiver ID is required' });
    }

    try {
      const notificationStmt = db.prepare('INSERT INTO notifications (user_id, type, reference_id) VALUES (?, ?, ?)');
      notificationStmt.run(receiverId, 'friend_request', requesterId);
      const stmt = db.prepare('INSERT INTO friends (requester_id, receiver_id, status) VALUES (?, ?, ?)');
      stmt.run(requesterId, receiverId, 'pending');
      res.status(201).json({ message: 'Friend request sent successfully' });
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.post('/api/friends/respond', authenticateToken, (req: AuthenticatedRequest, res) => {
    const { requesterId, status } = req.body; // status can be 'accepted' or 'rejected'
    const receiverId = req.user?.id;

    if (!requesterId || !status) {
      return res.status(400).json({ message: 'Requester ID and status are required' });
    }

    if (status === 'accepted') {
      const stmt = db.prepare('UPDATE friends SET status = ? WHERE requester_id = ? AND receiver_id = ?');
      stmt.run('accepted', requesterId, receiverId);
      res.json({ message: 'Friend request accepted' });
    } else if (status === 'rejected') {
      const stmt = db.prepare('DELETE FROM friends WHERE requester_id = ? AND receiver_id = ?');
      stmt.run(requesterId, receiverId);
      res.json({ message: 'Friend request rejected' });
    } else {
      res.status(400).json({ message: 'Invalid status' });
    }
  });

  app.get('/api/friends', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user?.id;

    try {
      const stmt = db.prepare(`
        SELECT users.id, users.username
        FROM friends
        JOIN users ON (friends.requester_id = users.id OR friends.receiver_id = users.id)
        WHERE (friends.requester_id = ? OR friends.receiver_id = ?) AND friends.status = 'accepted' AND users.id != ?
      `);
      const friends = stmt.all(userId, userId, userId);
      res.json(friends);
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.get('/api/friends/pending', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user?.id;

    try {
      const stmt = db.prepare(`
        SELECT users.id, users.username
        FROM friends
        JOIN users ON friends.requester_id = users.id
        WHERE friends.receiver_id = ? AND friends.status = 'pending'
      `);
      const requests = stmt.all(userId);
      res.json(requests);
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.post('/api/messages', authenticateToken, (req: AuthenticatedRequest, res) => {
    const { receiverId, content } = req.body;
    const senderId = req.user?.id;

    if (!receiverId || !content) {
      return res.status(400).json({ message: 'Receiver ID and content are required' });
    }

    try {
      const stmt = db.prepare('INSERT INTO messages (sender_id, receiver_id, content) VALUES (?, ?, ?)');
      const info = stmt.run(senderId, receiverId, content);
      res.status(201).json({ message: 'Message sent successfully', messageId: info.lastInsertRowid });
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.get('/api/messages/:friendId', authenticateToken, (req: AuthenticatedRequest, res) => {
    const friendId = parseInt(req.params.friendId, 10);
    const userId = req.user?.id;

    try {
      const stmt = db.prepare(`
        SELECT messages.*, users.username as sender_username
        FROM messages
        JOIN users ON messages.sender_id = users.id
        WHERE (sender_id = ? AND receiver_id = ?) OR (sender_id = ? AND receiver_id = ?)
        ORDER BY created_at ASC
      `);
      const messages = stmt.all(userId, friendId, friendId, userId);
      res.json(messages);
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.post('/api/plans', authenticateToken, (req: AuthenticatedRequest, res) => {
    const { friendId, title } = req.body;
    const userId = req.user?.id;

    if (!friendId || !title) {
      return res.status(400).json({ message: 'Friend ID and title are required' });
    }

    try {
      const stmt = db.prepare('INSERT INTO shared_plans (user1_id, user2_id, title, created_by) VALUES (?, ?, ?, ?)');
      const info = stmt.run(userId, friendId, title, userId);
      res.status(201).json({ message: 'Plan created successfully', planId: info.lastInsertRowid });
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.get('/api/plans/:friendId', authenticateToken, (req: AuthenticatedRequest, res) => {
    const friendId = parseInt(req.params.friendId, 10);
    const userId = req.user?.id;

    try {
      const stmt = db.prepare(`
        SELECT *
        FROM shared_plans
        WHERE (user1_id = ? AND user2_id = ?) OR (user1_id = ? AND user2_id = ?)
        ORDER BY created_at DESC
      `);
      const plans = stmt.all(userId, friendId, friendId, userId);
      res.json(plans);
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.put('/api/plans/:planId/complete', authenticateToken, (req: AuthenticatedRequest, res) => {
    const planId = parseInt(req.params.planId, 10);

    try {
      const stmt = db.prepare('UPDATE shared_plans SET is_completed = 1 WHERE id = ?');
      stmt.run(planId);
      res.json({ message: 'Plan marked as complete' });
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.post('/api/jars', authenticateToken, (req: AuthenticatedRequest, res) => {
    const { friendId, capacity } = req.body;
    const userId = req.user?.id;

    if (!friendId || !capacity) {
      return res.status(400).json({ message: 'Friend ID and capacity are required' });
    }

    try {
      const stmt = db.prepare('INSERT INTO jars (user1_id, user2_id, capacity) VALUES (?, ?, ?)');
      const info = stmt.run(userId, friendId, capacity);
      res.status(201).json({ message: 'Jar created successfully', jarId: info.lastInsertRowid });
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.get('/api/jars/:friendId', authenticateToken, (req: AuthenticatedRequest, res) => {
    const friendId = parseInt(req.params.friendId, 10);
    const userId = req.user?.id;

    try {
      const stmt = db.prepare(`
        SELECT j.*, jt.amount, jt.type, jt.note, jt.created_at as transaction_created_at, u.username as created_by_username
        FROM jars j
        LEFT JOIN jar_transactions jt ON j.id = jt.jar_id
        LEFT JOIN users u ON jt.created_by = u.id
        WHERE (j.user1_id = ? AND j.user2_id = ?) OR (j.user1_id = ? AND j.user2_id = ?)
      `);
      const rows = stmt.all(userId, friendId, friendId, userId);
      if (rows.length === 0) {
        return res.json(null);
      }

      const jar = {
        id: rows[0].id,
        capacity: rows[0].capacity,
        current_balance: rows[0].current_balance,
        transactions: rows[0].transaction_created_at ? rows.map(r => ({
          amount: r.amount,
          type: r.type,
          note: r.note,
          created_at: r.transaction_created_at,
          created_by: r.created_by_username,
        })) : [],
      };

      res.json(jar);
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.post('/api/jars/:jarId/transaction', authenticateToken, (req: AuthenticatedRequest, res) => {
    const jarId = parseInt(req.params.jarId, 10);
    const { amount, type, note } = req.body;
    const userId = req.user?.id;

    if (!amount || !type) {
      return res.status(400).json({ message: 'Amount and type are required' });
    }

    try {
      db.transaction(() => {
        const stmt = db.prepare('INSERT INTO jar_transactions (jar_id, amount, type, note, created_by) VALUES (?, ?, ?, ?, ?)');
        stmt.run(jarId, amount, type, note, userId);

        const updateStmt = db.prepare(`
          UPDATE jars
          SET current_balance = current_balance + ?
          WHERE id = ?
        `);
        const amountToUpdate = type === 'lent' ? amount : -amount;
        updateStmt.run(amountToUpdate, jarId);
      })();
      res.status(201).json({ message: 'Transaction recorded successfully' });
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.get('/api/profile/:username', (req, res) => {
    const { username } = req.params;
    try {
      const userStmt = db.prepare('SELECT id, username, display_name, avatar_url, bio FROM users WHERE username = ?');
      const user = userStmt.get(username);

      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }

      const postsStmt = db.prepare('SELECT * FROM posts WHERE user_id = ? ORDER BY created_at DESC');
      const posts = postsStmt.all((user as any).id);

      res.json({ user, posts });
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.put('/api/profile', authenticateToken, (req: AuthenticatedRequest, res) => {
    const { displayName, avatarUrl, bio } = req.body;
    const userId = req.user?.id;

    try {
      const stmt = db.prepare('UPDATE users SET display_name = ?, avatar_url = ?, bio = ? WHERE id = ?');
      stmt.run(displayName, avatarUrl, bio, userId);
      res.json({ message: 'Profile updated successfully' });
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.get('/api/notifications', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user?.id;

    try {
      const stmt = db.prepare(`
        SELECT * FROM notifications
        WHERE user_id = ?
        ORDER BY created_at DESC
      `);
      const notifications = stmt.all(userId);
      res.json(notifications);
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.post('/api/notifications/read', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user?.id;
    try {
      const stmt = db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?');
      stmt.run(userId);
      res.json({ message: 'Notifications marked as read' });
    } catch (error: any) {
      res.status(500).json({ message: 'Internal server error', error: error.message });
    }
  });

  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // In production, serve the built static files
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (req, res) => {
      res.sendFile(path.resolve(__dirname, 'dist', 'index.html'));
    });
  }

  const PORT = 3000;
  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server is listening on port ${PORT}`);
  });

  const wss = new WebSocketServer({ server });

  wss.on('connection', (ws) => {
    console.log('Client connected');
    ws.on('message', (message) => {
      console.log(`Received message => ${message}`);
      // Broadcast message to all clients
      wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(message.toString());
        }
      });
    });
    ws.on('close', () => {
      console.log('Client disconnected');
    });
  });
}

createServer();
