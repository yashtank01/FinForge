import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';

const AdminLogin = () => {
    const [masterKey, setMasterKey] = useState('');
    const [error, setError] = useState('');
    const navigate = useNavigate();

    const handleLogin = async (e) => {
        e.preventDefault();
        try {
            // Using built-in fetch instead of axios
            const response = await fetch('https://finforge-backend-dvlz.onrender.com/api/admin/login', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ masterKey }),
            });

            const data = await response.json();

            if (data.success) {
                // If the key is correct, save a "flag" in the browser session
                sessionStorage.setItem('isAdminLoggedIn', 'true');
                navigate('/admin'); // Send them to the admin panel
            } else {
                setError('Invalid Master Key. Access Denied.');
            }
        } catch (err) {
            setError('Server error. Please try again later.');
        }
    };

    return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-gray-100 p-4">
            <form onSubmit={handleLogin} className="bg-white p-8 rounded-lg shadow-md w-full max-w-md">
                <h2 className="text-2xl font-bold mb-6 text-center text-gray-800">Admin Portal</h2>
                
                {error && <p className="text-red-500 bg-red-100 p-2 rounded mb-4 text-sm text-center">{error}</p>}
                
                <input
                    type="password"
                    placeholder="Enter Master Key"
                    value={masterKey}
                    onChange={(e) => setMasterKey(e.target.value)}
                    className="w-full p-3 border border-gray-300 rounded mb-4 focus:outline-none focus:border-blue-500"
                    required
                />
                <button 
                    type="submit" 
                    className="w-full bg-blue-600 text-white font-bold p-3 rounded hover:bg-blue-700 transition"
                >
                    Unlock Admin Panel
                </button>
            </form>
        </div>
    );
};

export default AdminLogin;