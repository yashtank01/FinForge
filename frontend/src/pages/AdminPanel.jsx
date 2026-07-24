import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

const AdminPanel = () => {
    const navigate = useNavigate();

    useEffect(() => {
        // Check if the admin logged in during this session
        const isLogged = sessionStorage.getItem('isAdminLoggedIn');
        
        if (!isLogged) {
            // Kick them to the master key screen if they aren't authorized
            navigate('/admin-login'); 
        }
    }, [navigate]);

    const handleLogout = () => {
        sessionStorage.removeItem('isAdminLoggedIn');
        navigate('/admin-login');
    };

    return (
        <div className="p-6">
            <div className="flex justify-between items-center mb-6">
                <h1 className="text-3xl font-bold">Admin Dashboard</h1>
                <button 
                    onClick={handleLogout} 
                    className="bg-red-500 text-white px-4 py-2 rounded hover:bg-red-600"
                >
                    Admin Logout
                </button>
            </div>
            {/* The rest of your Admin Panel code goes here */}
        </div>
    );
};

export default AdminPanel;