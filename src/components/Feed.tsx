import { useState, useEffect, useContext } from 'react';
import { AuthContext } from '../AuthContext';
import Post from './Post';

export default function Feed() {
  const [posts, setPosts] = useState<any[]>([]);
  const [content, setContent] = useState('');
  const [privacy, setPrivacy] = useState('public');
  const [activityTag, setActivityTag] = useState('');
  const { isAuthenticated } = useContext(AuthContext);

  const fetchPosts = async () => {
    try {
      const response = await fetch('/api/posts');
      const data = await response.json();
      setPosts(data);
    } catch (error) {
      console.error('Error fetching posts:', error);
    }
  };

  useEffect(() => {
    fetchPosts();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, privacy, activity_tag: activityTag }),
      });
      if (response.ok) {
        setContent('');
        setPrivacy('public');
        setActivityTag('');
        fetchPosts();
      }
    } catch (error) {
      console.error('Error creating post:', error);
    }
  };

  return (
    <div>
      {isAuthenticated && (
        <form onSubmit={handleSubmit} className="bg-white p-4 rounded-lg shadow mb-8">
          <h3 className="text-lg font-bold mb-2">Create a Post</h3>
          <textarea
            className="w-full p-2 border rounded mb-2"
            placeholder="What's on your mind?"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          ></textarea>
          <div className="flex justify-between items-center">
            <div>
              <select value={privacy} onChange={(e) => setPrivacy(e.target.value)} className="mr-2 border rounded p-1">
                <option value="public">Public</option>
                <option value="friends">Friends</option>
              </select>
              <input
                type="text"
                placeholder="Activity Tag (e.g., Travel)"
                value={activityTag}
                onChange={(e) => setActivityTag(e.target.value)}
                className="border rounded p-1"
              />
            </div>
            <button type="submit" className="bg-amber-500 text-white px-4 py-2 rounded hover:bg-amber-600">
              Post
            </button>
          </div>
        </form>
      )}
      <div>
        {posts.map((post) => (
          <Post key={post.id} post={post} />
        ))}
      </div>
    </div>
  );
}

