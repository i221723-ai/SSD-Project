import React, { useState, useEffect } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { api } from '../utils/api'
import toast from 'react-hot-toast'

const Navbar = () => {
    const state = useSelector(state => state.handleCart)
    const [isLoggedIn, setIsLoggedIn] = useState(false)
    const [user, setUser] = useState(null)
    const [showUserMenu, setShowUserMenu] = useState(false)
    const navigate = useNavigate()

    useEffect(() => {
        const token = localStorage.getItem('token')
        const userData = localStorage.getItem('user')
        setIsLoggedIn(!!token)
        if (userData) {
            setUser(JSON.parse(userData))
        }
        // Fetch profile to get role if logged in
        if (token) {
            api.getProfile().then(profile => {
                if (profile.role) {
                    setUser(prev => ({ ...prev, role: profile.role }))
                }
            }).catch(() => {})
        }
    }, [])

    const handleLogout = async () => {
        await api.logout()
        setIsLoggedIn(false)
        setUser(null)
        toast.success('Logged out successfully')
        navigate('/')
        window.location.reload()
    }

    return (
        <nav className="navbar navbar-expand-lg navbar-light bg-light py-3 sticky-top">
            <div className="container">
                <NavLink className="navbar-brand fw-bold fs-4 px-2" to="/"> React Ecommerce</NavLink>
                <button className="navbar-toggler mx-2" type="button" data-toggle="collapse" data-target="#navbarSupportedContent" aria-controls="navbarSupportedContent" aria-expanded="false" aria-label="Toggle navigation">
                    <span className="navbar-toggler-icon"></span>
                </button>

                <div className="collapse navbar-collapse" id="navbarSupportedContent">
                    <ul className="navbar-nav m-auto my-2 text-center">
                        <li className="nav-item">
                            <NavLink className="nav-link" to="/">Home </NavLink>
                        </li>
                        <li className="nav-item">
                            <NavLink className="nav-link" to="/product">Products</NavLink>
                        </li>
                        <li className="nav-item">
                            <NavLink className="nav-link" to="/about">About</NavLink>
                        </li>
                        <li className="nav-item">
                            <NavLink className="nav-link" to="/contact">Contact</NavLink>
                        </li>
                    </ul>
                    <div className="buttons text-center">
                        {isLoggedIn ? (
                            <>
                                <div className="dropdown m-2" style={{ position: 'relative' }}>
                                    <button 
                                        className="btn btn-outline-dark" 
                                        type="button" 
                                        onClick={() => setShowUserMenu(!showUserMenu)}
                                    >
                                        <i className="fa fa-user mr-1"></i> {user?.name || user?.email}
                                        <i className={`fa fa-chevron-${showUserMenu ? 'up' : 'down'} ml-1`}></i>
                                    </button>
                                    {showUserMenu && (
                                        <ul 
                                            className="dropdown-menu show" 
                                            style={{ 
                                                position: 'absolute', 
                                                right: 0, 
                                                top: '100%', 
                                                zIndex: 1000,
                                                minWidth: '200px'
                                            }}
                                        >
                                            <li>
                                                <NavLink 
                                                    className="dropdown-item" 
                                                    to="/profile"
                                                    onClick={() => setShowUserMenu(false)}
                                                >
                                                    <i className="fa fa-user mr-2"></i> My Profile
                                                </NavLink>
                                            </li>
                                            <li>
                                                <NavLink 
                                                    className="dropdown-item" 
                                                    to="/addresses"
                                                    onClick={() => setShowUserMenu(false)}
                                                >
                                                    <i className="fa fa-map-marker-alt mr-2"></i> Addresses
                                                </NavLink>
                                            </li>
                                            <li>
                                                <NavLink 
                                                    className="dropdown-item" 
                                                    to="/payment-methods"
                                                    onClick={() => setShowUserMenu(false)}
                                                >
                                                    <i className="fa fa-credit-card mr-2"></i> Payment Methods
                                                </NavLink>
                                            </li>
                                            <li><hr className="dropdown-divider" /></li>
                                            <li>
                                                <NavLink 
                                                    className="dropdown-item" 
                                                    to="/devices"
                                                    onClick={() => setShowUserMenu(false)}
                                                >
                                                    <i className="fa fa-mobile-alt mr-2"></i> My Devices
                                                </NavLink>
                                            </li>
                                            <li>
                                                <NavLink 
                                                    className="dropdown-item" 
                                                    to="/login-history"
                                                    onClick={() => setShowUserMenu(false)}
                                                >
                                                    <i className="fa fa-history mr-2"></i> Login History
                                                </NavLink>
                                            </li>
                                            {user?.role === 'admin' && (
                                                <>
                                                    <li><hr className="dropdown-divider" /></li>
                                                    <li>
                                                        <NavLink 
                                                            className="dropdown-item" 
                                                            to="/admin"
                                                            onClick={() => setShowUserMenu(false)}
                                                        >
                                                            <i className="fa fa-cog mr-2"></i> Admin Dashboard
                                                        </NavLink>
                                                    </li>
                                                </>
                                            )}
                                            <li><hr className="dropdown-divider" /></li>
                                            <li>
                                                <button 
                                                    className="dropdown-item" 
                                                    onClick={() => {
                                                        setShowUserMenu(false);
                                                        handleLogout();
                                                    }}
                                                >
                                                    <i className="fa fa-sign-out-alt mr-2"></i> Logout
                                                </button>
                                            </li>
                                        </ul>
                                    )}
                                </div>
                            </>
                        ) : (
                            <>
                                <NavLink to="/login" className="btn btn-outline-dark m-2">
                                    <i className="fa fa-sign-in-alt mr-1"></i> Login
                                </NavLink>
                                <NavLink to="/register" className="btn btn-outline-dark m-2">
                                    <i className="fa fa-user-plus mr-1"></i> Register
                                </NavLink>
                            </>
                        )}
                        <NavLink to="/cart" className="btn btn-outline-dark m-2">
                            <i className="fa fa-cart-shopping mr-1"></i> Cart ({state.length}) 
                        </NavLink>
                    </div>
                </div>


            </div>
        </nav>
    )
}

export default Navbar