import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import Comment from './Comment';

export default function Post({ post }: { post: any }) {
  const [likes, setLikes] = useState(post.like_count || 0);
  const [comments, setComments] = useState<any[]>([]);
  const [showComments, setShowComments] = useState(false);
  const [newComment, setNewComment] = useState('');

  const fetchComments = async () => {
    try {
      const response = await fetch(`/api/posts/${post.id}/comments`);
      const data = await response.json();
      setComments(data);
    } catch (error) {
      console.error('Error fetching comments:', error);
    }
  };

  useEffect(() => {
    if (showComments) {
      fetchComments();
    }
  }, [showComments]);

  const handleLike = async () => {
    try {
      const response = await fetch(`/api/posts/${post.id}/like`, { method: 'POST' });
      if (response.ok) {
        // Optimistically update likes
        const data = await response.json();
        if (data.message === 'Post liked successfully') {
          setLikes(likes + 1);
        } else {
          setLikes(likes - 1);
        }
      }
    } catch (error) {
      console.error('Error liking post:', error);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const response = await fetch(`/api/posts/${post.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content: newComment }),
      });
      if (response.ok) {
        setNewComment('');
        fetchComments();
      }
    } catch (error) {
      console.error('Error adding comment:', error);
    }
  };

  return (
    <div className="bg-white p-4 rounded-lg shadow mb-4">
      <div className="flex items-center mb-2">
        <img src={post.avatar_url || 'https://i.pravatar.cc/40'} alt={post.username} className="w-10 h-10 rounded-full mr-3" />
        <div>
          <Link to={`/profile/${post.username}`} className="font-bold hover:underline">{post.username}</Link>
          <p className="text-sm text-gray-500">{new Date(post.created_at).toLocaleString()}</p>
        </div>
      </div>
      <p>{post.content}</p>
      {post.activity_tag && <span className="text-sm text-amber-600 bg-amber-100 rounded-full px-2 py-1 mt-2 inline-block">{post.activity_tag}</span>}
      <div className="flex items-center mt-4 text-gray-500">
        <button onClick={handleLike} className="flex items-center mr-4 hover:text-amber-600">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M3.172 5.172a4 4 0 015.656 0L10 6.343l1.172-1.171a4 4 0 115.656 5.656L10 17.657l-6.828-6.829a4 4 0 010-5.656z" clipRule="evenodd" /></svg>
          {likes} Likes
        </button>
        <button onClick={() => setShowComments(!showComments)} className="flex items-center hover:text-amber-600">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 mr-1" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M18 10c0 3.866-3.582 7-8 7a8.892 8.892 0 01-4.13-1.037l-3.425 1.426a.5.5 0 01-.65-.65l1.426-3.425A8.892 8.892 0 012 10c0-3.866 3.582-7 8-7s8 3.134 8 7zM4.415 13.585a6.893 6.893 0 003.456 1.903A6.98 6.98 0 0010 16c3.314 0 6-2.686 6-6s-2.686-6-6-6-6 2.686-6 6c0 1.448.51 2.774 1.373 3.828l-1.03 2.484 2.484-1.03a6.893 6.893 0 001.588-.697z" clipRule="evenodd" /></svg>
          {comments.length} Comments
        </button>
      </div>
      {showComments && (
        <div className="mt-4">
          <form onSubmit={handleCommentSubmit} className="flex">
            <input
              type="text"
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              placeholder="Add a comment..."
              className="w-full p-2 border rounded-l-lg"
            />
            <button type="submit" className="bg-amber-500 text-white px-4 rounded-r-lg hover:bg-amber-600">Post</button>
          </form>
          <div>
            {comments.map((comment) => (
              <Comment key={comment.id} comment={comment} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

