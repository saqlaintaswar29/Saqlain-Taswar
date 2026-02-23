/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter as Router, Routes, Route, Link } from 'react-router-dom';
import { useContext } from 'react';
import Feed from './components/Feed';
import Friends from './components/Friends';
import Notifications from './components/Notifications';
import Profile from './components/Profile';
import Login from './components/Login';
import Register from './components/Register';
import { AuthContext } from './AuthContext';
import ProtectedRoute from './components/ProtectedRoute';
import FriendSpace from './components/FriendSpace';

function App() {
  const { isAuthenticated, logout } = useContext(AuthContext);

  return (
    <Router>
      <div className="font-sans bg-gray-50 text-gray-900 min-h-screen">
        <nav className="bg-white border-b border-gray-200">
          <div className="max-w-4xl mx-auto px-4">
            <div className="flex justify-between items-center py-4">
              <Link to="/" className="text-2xl font-bold text-amber-600 font-display">Chuddy Buddy</Link>
              <div className="flex items-center space-x-6">
                {isAuthenticated ? (
                  <>
                    <Link to="/" className="text-gray-600 hover:text-amber-600">Feed</Link>
                    <Link to="/friends" className="text-gray-600 hover:text-amber-600">Friends</Link>
                    <Link to="/notifications" className="text-gray-600 hover:text-amber-600">Notifications</Link>
                    <Link to="/profile" className="text-gray-600 hover:text-amber-600">Profile</Link>
                    <button onClick={logout} className="text-gray-600 hover:text-amber-600">Logout</button>
                  </>
                ) : (
                  <>
                    <Link to="/login" className="text-gray-600 hover:text-amber-600">Login</Link>
                    <Link to="/register" className="text-gray-600 hover:text-amber-600">Register</Link>
                  </>
                )}
              </div>
            </div>
          </div>
        </nav>
        <main className="max-w-4xl mx-auto px-4 py-8">
          <Routes>
            <Route element={<ProtectedRoute />}>
              <Route path="/" element={<Feed />} />
              <Route path="/friends" element={<Friends />} />
              <Route path="/notifications" element={<Notifications />} />
              <Route path="/profile/" element={<Profile />} />
              <Route path="/profile/:username" element={<Profile />} />
              <Route path="/friend/:friendId" element={<FriendSpace />} />
            </Route>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
          </Routes>
        </main>
      </div>
    </Router>
  );
}

export default App;

