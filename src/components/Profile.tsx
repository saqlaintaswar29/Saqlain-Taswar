import { useState, useEffect, useContext } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { AuthContext } from '../AuthContext';
import Post from './Post';

export default function Profile() {
  const { username: routeUsername } = useParams<{ username: string }>();
  const { isAuthenticated, user: currentUser } = useContext(AuthContext);
  const [profile, setProfile] = useState<any>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bio, setBio] = useState('');
  const navigate = useNavigate();

  // Determine which username to use
  const username = routeUsername || currentUser?.username;

  const fetchProfile = async () => {
    if (!username) return;
    try {
      const response = await fetch(`/api/profile/${username}`);
      if (response.ok) {
        const data = await response.json();
        setProfile(data);
        setDisplayName(data.user.display_name || '');
        setAvatarUrl(data.user.avatar_url || '');
        setBio(data.user.bio || '');
      } else {
        console.error('Failed to fetch profile');
      }
    } catch (error) {
      console.error('Error fetching profile:', error);
    }
  };

  useEffect(() => {
    fetchProfile();
  }, [username]);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await fetch('/api/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName, avatarUrl, bio }),
      });
      setIsEditing(false);
      fetchProfile();
    } catch (error) {
      console.error('Error updating profile:', error);
    }
  };

  if (!profile) {
    return <div>Loading...</div>;
  }

  const isOwnProfile = isAuthenticated && currentUser && profile.user.username === currentUser.username;

  return (
    <div>
      <div className="bg-white p-6 rounded-lg shadow mb-8 flex items-center">
        <img src={profile.user.avatar_url || 'https://i.pravatar.cc/150'} alt={profile.user.username} className="w-24 h-24 rounded-full mr-6" />
        <div>
          <h2 className="text-3xl font-bold">{profile.user.display_name || profile.user.username}</h2>
          <p className="text-gray-600">@{profile.user.username}</p>
          <p className="mt-2">{profile.user.bio}</p>
          {isOwnProfile && !isEditing && <button onClick={() => setIsEditing(true)} className="mt-4 bg-amber-500 text-white px-4 py-2 rounded hover:bg-amber-600">Edit Profile</button>}
        </div>
      </div>

      {isEditing && (
        <form onSubmit={handleUpdateProfile} className="bg-white p-6 rounded-lg shadow mb-8">
          <h3 className="text-xl font-bold mb-4">Edit Profile</h3>
          <div className="mb-4">
            <label className="block mb-1">Display Name</label>
            <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="w-full p-2 border rounded" />
          </div>
          <div className="mb-4">
            <label className="block mb-1">Avatar URL</label>
            <input type="text" value={avatarUrl} onChange={(e) => setAvatarUrl(e.target.value)} className="w-full p-2 border rounded" />
          </div>
          <div className="mb-4">
            <label className="block mb-1">Bio</label>
            <textarea value={bio} onChange={(e) => setBio(e.target.value)} className="w-full p-2 border rounded"></textarea>
          </div>
          <div className="flex justify-end">
            <button type="button" onClick={() => setIsEditing(false)} className="mr-2 text-gray-600">Cancel</button>
            <button type="submit" className="bg-amber-500 text-white px-4 py-2 rounded hover:bg-amber-600">Save</button>
          </div>
        </form>
      )}

      <div>
        <h3 className="text-2xl font-bold mb-4">Posts</h3>
        {profile.posts.map((post: any) => (
          <Post key={post.id} post={post} />
        ))}
      </div>
    </div>
  );
}

