import React, { useState, useEffect } from "react";
import { useTheme } from "../contexts/ThemeContext.jsx";
import { Card, CardContent, CardHeader, CardTitle } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { useLanguage } from "../contexts/LanguageContext";
import { Input } from "../components/ui/input";
import axios from 'axios';

import {
  ShoppingCart,
  DollarSign,
  Package,
  Heart,
  Search,
  Plus,
  Minus,
  Eye,
  MapPin,
  Calendar,
  ShoppingBag,
  Star,
  Truck,
  LogOut,
  Leaf,
  User,
  Filter,
  Bell,
  MessageCircle,
  Settings,
  CreditCard,
  Home,
  UserCircle,
  Phone,
  Mail,
  Edit3,
  ShieldCheck,
  Gift,
  X,
  Moon,
  Sun,
  Download,
  Shield,
  Trash2,
  Volume2,
  VolumeX,
  CheckCircle,
  AlertCircle,
  Info,
  Save,
  CheckCircle2,
  FileText,
  Store,
  Wallet
} from 'lucide-react';
import StatsCard from '../components/StatsCard';

const BuyerDashboard = () => {
  const [products, setProducts] = useState([]);
  const [orders, setOrders] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [cartItems, setCartItems] = useState([]);
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(true);
  const [sortBy, setSortBy] = useState('name');
  const [priceRange, setPriceRange] = useState([0, 10000]);
  const [activePromotions, setActivePromotions] = useState([]);
  const [recentActivities, setRecentActivities] = useState([]);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [showProfile, setShowProfile] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [userProfile, setUserProfile] = useState({});
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [error, setError] = useState('');

  // ✅ PAYMENT STATES
  const [walletBalance, setWalletBalance] = useState(0);
  const [showWalletModal, setShowWalletModal] = useState(false);
  const [depositAmount, setDepositAmount] = useState('');
  const [walletLoading, setWalletLoading] = useState(false);
  const [paymentLoading, setPaymentLoading] = useState(false);

  // ✅ BACKEND INTEGRATION CONSTANTS
  const BACKEND_URL = import.meta.env.VITE_BACKEND_URL || 'http://localhost:8002';
  const API_BASE = `${BACKEND_URL}/api`;

  // Use context instead of local state
  const { darkMode, toggleDarkMode, language, changeLanguage } = useTheme();
  const { t } = useLanguage();

  const [notifications, setNotifications] = useState({
    orderUpdates: true,
    priceAlerts: true,
    newProducts: false,
    promotions: true,
    soundEnabled: true
  });

  const [notificationsList, setNotificationsList] = useState([
    {
      id: 1,
      type: 'info',
      title: 'Welcome to FarmConnect!',
      message: 'Start exploring fresh farm products from local farmers.',
      time: '2 hours ago',
      read: false,
      icon: Info
    },
    {
      id: 2,
      type: 'promotion',
      title: 'Special Offer',
      message: 'Get 10% off on your first order with code WELCOME10',
      time: '1 day ago',
      read: false,
      icon: Gift
    }
  ]);

  const categories = ['all', 'Vegetables', 'Fruits', 'Tubers', 'Grains', 'Dairy', 'Spices', 'Herbs'];
  const languages = [
    { code: 'en', name: 'English' },
    { code: 'fr', name: 'French' },
    { code: 'es', name: 'Spanish' },
    { code: 'yo', name: 'Yoruba' },
    { code: 'ig', name: 'Igbo' },
    { code: 'ha', name: 'Hausa' }
  ];

  // Get user from localStorage
  const currentUser = JSON.parse(localStorage.getItem('user') || '{}');

  // ✅ AUTH HEADERS FUNCTION
  // ✅ FIXED: CORRECT AUTH HEADERS FUNCTION
const getAuthHeaders = () => {
  const token = localStorage.getItem('authToken');
  console.log('🔐 Token from localStorage:', token ? 'Present' : 'Missing');

  if (!token) {
    console.error('❌ No auth token found');
    window.location.href = '/login';
    return {};
  }

  return {
    'Authorization': `Bearer ${token}`,
    'Content-Type': 'application/json'
  };
};
  // ✅ TEST AUTH FUNCTION
  const testAuth = async () => {
    const token = localStorage.getItem('authToken');
    console.log('🔐 Token:', token);

    try {
      const response = await axios.get(`${API_BASE}/auth/profile`, {
        headers: getAuthHeaders()
      });
      console.log('✅ Token is valid:', response.data);
      return true;
    } catch (error) {
      console.error('❌ Token validation failed:', error.response?.data);
      return false;
    }
  };

  // ✅ LOAD WALLET BALANCE
  // ✅ ADD PROPER ERROR HANDLING
const loadWalletBalance = async () => {
  try {
    console.log('💰 Loading wallet balance...');
    const response = await axios.get(`${API_BASE}/wallet/balance`, {
      headers: getAuthHeaders()
    });

    console.log('✅ Wallet balance loaded:', response.data);
    setWalletBalance(response.data.balance || 0);
    return response.data.balance || 0;
  } catch (error) {
    console.error('❌ Error loading wallet balance:', error);

    // If endpoint doesn't exist, use a default value
    if (error.response?.status === 404) {
      console.log('⚠️ Wallet endpoint not found, using default balance');
      setWalletBalance(0);
      return 0;
    }

    setWalletBalance(0);
    return 0;
  }
};
  // ✅ CORRECTED: LOAD PRODUCTS FROM BACKEND
  const loadProducts = async () => {
    try {
      console.log('🛍️ Loading products from backend...');
      const response = await axios.get(`${API_BASE}/products`, {
        headers: getAuthHeaders()
      });

      console.log('✅ Products loaded:', response.data.length);

      // Transform product data
      const productsWithFullUrls = response.data.map(product => {
        const images = product.images?.map((img, index) => {
          const imageUrl = img;
          let finalUrl = imageUrl;
          if (imageUrl && !imageUrl.startsWith('http')) {
            if (imageUrl.startsWith('/media/')) {
              finalUrl = `${BACKEND_URL}${imageUrl}`;
            } else if (imageUrl.startsWith('media/')) {
              finalUrl = `${BACKEND_URL}/${imageUrl}`;
            } else {
              finalUrl = `${BACKEND_URL}/media/${imageUrl}`;
            }
          }
          return finalUrl;
        }) || [];

        return {
          ...product,
          images: images,
          farmer_name: product.farmer?.farm_name || `${product.farmer?.first_name} ${product.farmer?.last_name}` || 'Local Farm',
          quantity_available: product.stock_quantity
        };
      });

      setProducts(productsWithFullUrls);
      return productsWithFullUrls;
    } catch (error) {
      console.error('❌ Error loading products:', error);
      setProducts([]);
      return [];
    }
  };

  // ✅ LOAD ORDERS FROM BACKEND
  const loadOrders = async () => {
    try {
      console.log('📦 Loading orders from backend...');
      const response = await axios.get(`${API_BASE}/orders/my-orders`, {
        headers: getAuthHeaders()
      });

      console.log('✅ Orders loaded:', response.data.length);
      setOrders(response.data || []);
      return response.data || [];
    } catch (error) {
      console.error('❌ Error loading orders:', error);
      setOrders([]);
      return [];
    }
  };

  // ✅ LOAD USER PROFILE FROM BACKEND
  const loadUserProfile = async () => {
    try {
      console.log('👤 Loading user profile from backend...');
      const response = await axios.get(`${API_BASE}/auth/profile`, {
        headers: getAuthHeaders()
      });

      console.log('✅ User profile loaded:', response.data);

      const userData = response.data;
      const updatedProfile = {
        ...userData,
        first_name: userData.first_name || currentUser.first_name,
        last_name: userData.last_name || currentUser.last_name,
        email: userData.email || currentUser.email,
        phone: userData.phone || currentUser.phone,
        address: userData.address || currentUser.address,
        city: userData.city || currentUser.city,
        state: userData.state || currentUser.state,
        joinDate: userData.created_at || new Date().toISOString(),
        completedProfile: calculateProfileCompletion(userData),
        bio: userData.bio || 'FarmConnect buyer who loves fresh local produce!'
      };

      setUserProfile(updatedProfile);
      setProfileForm(updatedProfile);
      setSettingsForm({
        firstName: updatedProfile.first_name || '',
        lastName: updatedProfile.last_name || '',
        email: updatedProfile.email || '',
        phone: updatedProfile.phone || '',
        address: updatedProfile.address || ''
      });

      return updatedProfile;
    } catch (error) {
      console.error('❌ Error loading user profile:', error);
      const localProfile = {
        ...currentUser,
        joinDate: new Date().toISOString(),
        completedProfile: 85,
        phone: currentUser.phone || '+2348012345678',
        address: currentUser.address || 'No address provided',
        city: currentUser.city || 'Lagos',
        state: currentUser.state || 'Lagos',
        bio: 'FarmConnect buyer who loves fresh local produce!'
      };
      setUserProfile(localProfile);
      return localProfile;
    }
  };

  // ✅ PROFILE COMPLETION CALCULATOR
  const calculateProfileCompletion = (profile) => {
    const requiredFields = [
      'first_name', 'last_name', 'email', 'phone', 'address', 'city', 'state'
    ];

    let completedCount = 0;
    requiredFields.forEach(field => {
      if (profile[field] && profile[field].toString().trim() !== '') {
        completedCount += 1;
      }
    });

    const completion = Math.min(100, Math.round((completedCount / requiredFields.length) * 100));
    return completion;
  };

  // ✅ PROFILE COMPLETION COMPONENT
  const ProfileCompletionBar = ({ completion }) => {
    return (
      <div className={darkMode ? 'bg-blue-900/20 rounded-lg p-4' : 'bg-blue-50 rounded-lg p-4'}>
        <div className="flex items-center justify-between mb-2">
          <span className={`text-sm font-medium ${darkMode ? 'text-blue-300' : 'text-blue-800'}`}>
            Profile Completion
          </span>
          <span className={`text-sm font-bold ${darkMode ? 'text-blue-300' : 'text-blue-800'}`}>
            {completion}%
          </span>
        </div>
        <div className={`w-full rounded-full h-2 ${darkMode ? 'bg-blue-800' : 'bg-blue-200'}`}>
          <div
            className="bg-blue-600 h-2 rounded-full transition-all duration-300"
            style={{ width: `${completion}%` }}
          ></div>
        </div>
        <p className={`text-xs mt-2 ${darkMode ? 'text-blue-400' : 'text-blue-700'}`}>
          {completion === 100
            ? '🎉 Your profile is complete!'
            : `Complete your profile for better experience (${100 - completion}% remaining)`
          }
        </p>
      </div>
    );
  };

  useEffect(() => {
    const initializeDashboard = async () => {
      if (!currentUser.id) {
        window.location.href = '/login';
        return;
      }

      await testAuth();
      await loadData();
    };

    initializeDashboard();
  }, []);

  // ✅ UPDATED DATA LOADING FUNCTION WITH WALLET
const loadData = async () => {
  try {
    setLoading(true);
    setError('');

    // Load products first (most important)
    const productsData = await loadProducts();

    // Try to load other data, but don't fail if endpoints don't exist
    let ordersData = [];
    let profileData = {};
    let walletBalance = 0;

    try {
      ordersData = await loadOrders();
    } catch (error) {
      console.log('⚠️ Orders endpoint not available, using empty array');
    }

    try {
      profileData = await loadUserProfile();
    } catch (error) {
      console.log('⚠️ Profile endpoint not available, using local data');
      profileData = {
        ...currentUser,
        joinDate: new Date().toISOString(),
        completedProfile: 85,
        phone: currentUser.phone || '+2348012345678',
        address: currentUser.address || 'No address provided',
        city: currentUser.city || 'Lagos',
        state: currentUser.state || 'Lagos',
        bio: 'FarmConnect buyer who loves fresh local produce!'
      };
    }

    try {
      walletBalance = await loadWalletBalance();
    } catch (error) {
      console.log('⚠️ Wallet endpoint not available, using 0 balance');
    }

    // Set analytics with fallbacks
    setAnalytics({
      total_spent: ordersData.reduce((sum, order) => sum + (order.total_amount || 0), 0),
      total_orders: ordersData.length,
      favorite_farmers: new Set(productsData.map(p => p.farmer_id)).size,
      saved_products: favorites.length,
      wallet_balance: walletBalance,
      monthly_spending: [],
      category_spending: [],
      savings: 0,
      carbon_footprint: 0,
      local_support: 0
    });

  } catch (error) {
    console.error('❌ Error loading data:', error);

      if (error.response?.status === 401) {
        setError('Session expired. Please login again.');
        localStorage.removeItem('authToken');
        localStorage.removeItem('user');
        setTimeout(() => window.location.href = '/login', 2000);
      } else if (error.response?.status !== 404 && !error.message.includes('Network Error')) {
        setError('Failed to load data. Please try again.');
      }

      setAnalytics({
        total_spent: 0,
        total_orders: 0,
        favorite_farmers: 0,
        saved_products: 0,
        wallet_balance: 0,
        monthly_spending: [],
        category_spending: [],
        savings: 0,
        carbon_footprint: 0,
        local_support: 0
      });
    } finally {
      setLoading(false);
    }
  };

  // Helper functions
  const formatCurrency = (amount) => {
    return new Intl.NumberFormat('en-NG', {
      style: 'currency',
      currency: 'NGN'
    }).format(amount || 0);
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'No date';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  };

  const getStatusColor = (status) => {
    const colors = {
      'pending': 'bg-yellow-100 text-yellow-800 border-yellow-200 dark:bg-yellow-900 dark:text-yellow-300',
      'confirmed': 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900 dark:text-blue-300',
      'shipped': 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-900 dark:text-purple-300',
      'delivered': 'bg-emerald-100 text-emerald-800 border-emerald-200 dark:bg-emerald-900 dark:text-emerald-300',
      'cancelled': 'bg-red-100 text-red-800 border-red-200 dark:bg-red-900 dark:text-red-300'
    };
    return colors[status] || 'bg-gray-100 text-gray-800 border-gray-200 dark:bg-gray-800 dark:text-gray-300';
  };

  // Enhanced product filtering and sorting
  const filteredProducts = products
    .filter(product => {
      const matchesSearch = product.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           product.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                           product.farmer_name?.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || product.category === selectedCategory;
      const matchesPrice = product.price >= priceRange[0] && product.price <= priceRange[1];
      return matchesSearch && matchesCategory && matchesPrice;
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'price-low':
          return a.price - b.price;
        case 'price-high':
          return b.price - a.price;
        case 'rating':
          return (b.rating || 0) - (a.rating || 0);
        case 'name':
        default:
          return a.name?.localeCompare(b.name);
      }
    });

  // ✅ ENHANCED CART MANAGEMENT WITH QUANTITY VALIDATION
  const handleAddToCart = (product, quantity = 1) => {
    const existingItem = cartItems.find(item => item.product_id === product.id);
    const currentQuantity = existingItem ? existingItem.quantity : 0;
    const newQuantity = currentQuantity + quantity;

    if (newQuantity > product.stock_quantity) {
      alert(`❌ Sorry, only ${product.stock_quantity} ${product.unit}s of ${product.name} are available. You already have ${currentQuantity} in cart.`);
      return;
    }

    if (existingItem) {
      setCartItems(cartItems.map(item =>
        item.product_id === product.id
          ? { ...item, quantity: newQuantity, total: newQuantity * item.price }
          : item
      ));
    } else {
      const newItem = {
        product_id: product.id,
        product_name: product.name,
        price: product.price,
        unit: product.unit,
        quantity: quantity,
        images: product.images || [],
        farmer_name: product.farmer_name || 'Local Farm',
        farmer_id: product.farmer_id,
        stock_quantity: product.stock_quantity,
        total: product.price * quantity
      };
      setCartItems([...cartItems, newItem]);
    }

    setRecentActivities(prev => [{
      id: Date.now(),
      type: 'cart',
      message: `Added ${product.name} to cart`,
      time: 'Just now',
      icon: ShoppingCart
    }, ...prev.slice(0, 4)]);
  };

  const handleRemoveFromCart = (productId) => {
    setCartItems(cartItems.filter(item => item.product_id !== productId));
  };

  const handleUpdateQuantity = (productId, quantity) => {
    if (quantity <= 0) {
      handleRemoveFromCart(productId);
    } else {
      const cartItem = cartItems.find(item => item.product_id === productId);
      if (cartItem && quantity > cartItem.stock_quantity) {
        alert(`❌ Sorry, only ${cartItem.stock_quantity} ${cartItem.unit}s are available.`);
        return;
      }

      setCartItems(cartItems.map(item =>
        item.product_id === productId
          ? { ...item, quantity: quantity, total: quantity * item.price }
          : item
      ));
    }
  };

  const toggleFavorite = (productId) => {
    if (favorites.includes(productId)) {
      setFavorites(favorites.filter(id => id !== productId));
    } else {
      setFavorites([...favorites, productId]);
    }
  };

  const getCartItemQuantity = (productId) => {
    const item = cartItems.find(item => item.product_id === productId);
    return item ? item.quantity : 0;
  };

  const getTotalCartValue = () => {
    return cartItems.reduce((total, item) => total + (item.total || 0), 0);
  };

  const handleLogout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('authToken');
    window.location.href = '/login';
  };

  // ✅ REAL PAYMENT: INITIALIZE WALLET TOP-UP
  const handleWalletTopup = async () => {
    if (!depositAmount || depositAmount < 100) {
      alert('Please enter a valid amount (minimum ₦100)');
      return;
    }

    try {
      setWalletLoading(true);
      console.log('💰 Initializing wallet top-up...');

      const response = await axios.post(
        `${API_BASE}/payments/initialize-wallet-topup`,
        { amount: parseFloat(depositAmount) },
        { headers: getAuthHeaders() }
      );

      console.log('✅ Payment initialized:', response.data);

      if (response.data.authorization_url) {
        // Open Paystack payment in new window
        const paymentWindow = window.open(
          response.data.authorization_url,
          'PaystackPayment',
          'width=600,height=700,scrollbars=yes'
        );

        // Check for payment completion every 3 seconds
        const checkPaymentStatus = setInterval(async () => {
          if (paymentWindow.closed) {
            clearInterval(checkPaymentStatus);

            // Verify payment status
            const statusResponse = await axios.get(
              `${API_BASE}/payments/status/${response.data.reference}`,
              { headers: getAuthHeaders() }
            );

            if (statusResponse.data.status === 'success') {
              alert('🎉 Payment successful! Your wallet has been topped up.');
              await loadWalletBalance();
              await loadData();
              setDepositAmount('');
              setShowWalletModal(false);
            } else {
              alert('❌ Payment failed or was cancelled. Please try again.');
            }
          }
        }, 3000);
      }

    } catch (error) {
      console.error('❌ Error initializing payment:', error);
      alert(`❌ Payment initialization failed: ${error.response?.data?.detail || error.message}`);
    } finally {
      setWalletLoading(false);
    }
  };

  // ✅ UPDATED CHECKOUT FUNCTION WITH WALLET VALIDATION
  const handleCheckout = async () => {
    if (cartItems.length === 0) {
      alert('Your cart is empty!');
      return;
    }

    // Calculate total with fees
    const subtotal = getTotalCartValue();
    const deliveryFee = 1500;
    const serviceFee = 500;
    const totalAmount = subtotal + deliveryFee + serviceFee;

    // Check wallet balance
    if (walletBalance < totalAmount) {
      const shortage = totalAmount - walletBalance;
      alert(`❌ Insufficient wallet balance!\n\nRequired: ${formatCurrency(totalAmount)}\nAvailable: ${formatCurrency(walletBalance)}\nShortage: ${formatCurrency(shortage)}\n\nPlease add funds to your wallet to complete this order.`);
      setShowWalletModal(true);
      return;
    }

    // Validate all cart items before checkout
    for (const item of cartItems) {
      const product = products.find(p => p.id === item.product_id);
      if (!product) {
        alert(`❌ Product "${item.product_name}" is no longer available. Please remove it from cart.`);
        return;
      }

      if (item.quantity > product.stock_quantity) {
        alert(`❌ Sorry, only ${product.stock_quantity} ${product.unit}s of "${item.product_name}" are available. Please adjust your quantity.`);
        return;
      }
    }

    try {
      setPaymentLoading(true);
      setError('');

      // Prepare order data for API
      const orderData = {
        items: cartItems.map(item => ({
          product_id: item.product_id,
          quantity: item.quantity
        })),
        delivery_address: userProfile.address || "Please update your address in profile",
        delivery_type: "standard"
      };

      console.log('📤 Sending order data:', orderData);

      const response = await axios.post(
        `${API_BASE}/orders`,
        orderData,
        { headers: getAuthHeaders() }
      );

      console.log('✅ Order created:', response.data);

      if (response.data) {
        // Success - clear cart and update state
        alert(`🎉 Order placed successfully!\nOrder #${response.data.order_number}\nAmount: ${formatCurrency(totalAmount)}`);
        setCartItems([]);

        // Reload data to get latest products, orders, and wallet balance
        await loadData();

        // Add to recent activities
        setRecentActivities(prev => [{
          id: Date.now(),
          type: 'order',
          message: `Order #${response.data.order_number} placed for ${formatCurrency(totalAmount)}`,
          time: 'Just now',
          icon: Package
        }, ...prev.slice(0, 4)]);

        // Add notification
        setNotificationsList(prev => [{
          id: Date.now(),
          type: 'success',
          title: 'Order Placed!',
          message: `Your order #${response.data.order_number} has been placed successfully for ${formatCurrency(totalAmount)}.`,
          time: 'Just now',
          read: false,
          icon: CheckCircle
        }, ...prev]);

        // Switch to orders tab
        setActiveTab('orders');
      }
    } catch (error) {
      console.error('❌ Checkout error:', error);
      const errorMessage = error.response?.data?.detail || error.message;

      if (error.response?.status === 400 && errorMessage.includes('Insufficient wallet balance')) {
        setShowWalletModal(true);
      }

      setError(`Checkout failed: ${errorMessage}`);
      alert(`❌ Checkout failed: ${errorMessage}`);
    } finally {
      setPaymentLoading(false);
    }
  };

  const openProductModal = (product) => {
    setSelectedProduct(product);
  };

  const closeProductModal = () => {
    setSelectedProduct(null);
  };

  const handleLanguageChange = (newLanguage) => {
    changeLanguage(newLanguage);
  };

  const handleNotificationToggle = (key) => {
    setNotifications(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleExportData = () => {
    alert('Data export feature coming soon!');
  };

  const handleDeleteAccount = () => {
    if (confirm('Are you sure you want to delete your account? This action cannot be undone.')) {
      alert('Account deletion feature coming soon!');
    }
  };

  // Notification handlers
  const markNotificationAsRead = (notificationId) => {
    setNotificationsList(prev =>
      prev.map(notif =>
        notif.id === notificationId ? { ...notif, read: true } : notif
      )
    );
  };

  const markAllNotificationsAsRead = () => {
    setNotificationsList(prev =>
      prev.map(notif => ({ ...notif, read: true }))
    );
  };

  const deleteNotification = (notificationId) => {
    setNotificationsList(prev =>
      prev.filter(notif => notif.id !== notificationId)
    );
  };

  const unreadNotificationsCount = notificationsList.filter(notif => !notif.read).length;

  // Profile editing state
  const [editingProfile, setEditingProfile] = useState(false);
  const [profileForm, setProfileForm] = useState({});

  const startEditingProfile = () => {
    setProfileForm({ ...userProfile });
    setEditingProfile(true);
    setShowProfile(true);
  };

  // ✅ UPDATED PROFILE SAVING FUNCTION
  const saveProfile = async () => {
    try {
      console.log('💾 Saving profile to backend...', profileForm);

      const updateData = {
        first_name: profileForm.first_name || profileForm.firstName || '',
        last_name: profileForm.last_name || profileForm.lastName || '',
        phone: profileForm.phone || '',
        address: profileForm.address || '',
        city: profileForm.city || '',
        state: profileForm.state || '',
        bio: profileForm.bio || ''
      };

      console.log('📤 Sending profile update:', updateData);

      const response = await axios.put(
        `${API_BASE}/auth/profile`,
        updateData,
        { headers: getAuthHeaders() }
      );

      console.log('✅ Profile update response:', response.data);

      if (response.data.user) {
        const updatedUser = { ...currentUser, ...response.data.user };
        localStorage.setItem('user', JSON.stringify(updatedUser));

        await loadUserProfile();

        setEditingProfile(false);
        setShowProfile(false);

        alert('✅ Profile updated successfully!');
      }

    } catch (error) {
      console.error('❌ Error updating profile:', error.response?.data);
      alert('❌ Error updating profile. Please check all fields.');
    }
  };

  const cancelEditing = () => {
    setEditingProfile(false);
    setProfileForm({});
    setShowProfile(false);
  };

  // Settings form state
  const [settingsForm, setSettingsForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    address: ''
  });

  // Initialize settings form when userProfile loads
  useEffect(() => {
    if (userProfile.first_name) {
      setSettingsForm({
        firstName: userProfile.first_name || '',
        lastName: userProfile.last_name || '',
        email: userProfile.email || '',
        phone: userProfile.phone || '',
        address: userProfile.address || ''
      });
    }
  }, [userProfile]);

  // ✅ UPDATED SETTINGS SAVE FUNCTION
  const handleSettingsUpdate = async () => {
    try {
      console.log('⚙️ Updating settings via backend...', settingsForm);

      const updateData = {
        first_name: settingsForm.firstName || '',
        last_name: settingsForm.lastName || '',
        phone: settingsForm.phone || '',
        address: settingsForm.address || ''
      };

      console.log('📤 Sending settings update:', updateData);

      const response = await axios.put(
        `${API_BASE}/auth/profile`,
        updateData,
        { headers: getAuthHeaders() }
      );

      console.log('✅ Settings update response:', response.data);

      if (response.data.user) {
        const updatedUser = { ...currentUser, ...response.data.user };
        localStorage.setItem('user', JSON.stringify(updatedUser));

        await loadUserProfile();

        alert('✅ Settings updated successfully!');
      }

    } catch (error) {
      console.error('❌ Error updating settings:', error);

      let errorMessage = 'Error updating settings. Please try again.';
      if (error.response?.data) {
        const errorData = error.response.data;
        if (errorData.detail) {
          errorMessage = Array.isArray(errorData.detail)
            ? errorData.detail.map(err => err.msg || JSON.stringify(err)).join('\n')
            : errorData.detail;
        }
      }

      alert(`❌ ${errorMessage}`);
    }
  };

  // Navigation items
  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: Home, badge: null },
    { id: 'marketplace', label: 'Marketplace', icon: ShoppingCart, badge: null },
    { id: 'cart', label: 'My Cart', icon: ShoppingBag, badge: cartItems.length },
    { id: 'orders', label: 'My Orders', icon: Package, badge: orders.length },
    { id: 'favorites', label: 'Favorites', icon: Heart, badge: favorites.length },
    { id: 'settings', label: 'Settings', icon: Settings, badge: null },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 dark:from-gray-900 dark:via-gray-800 dark:to-gray-900 flex items-center justify-center">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 dark:text-gray-300">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${darkMode ? 'dark bg-gray-900' : 'bg-gray-50'} flex transition-colors duration-300`}>
      {/* Sidebar Navigation */}
      <div className={`w-64 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} shadow-lg border-r flex flex-col transition-colors duration-300`}>
        {/* Logo */}
        <div className={`p-6 border-b ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-gradient-to-r from-green-500 to-emerald-600 rounded-lg flex items-center justify-center">
              <Leaf className="h-5 w-5 text-white" />
            </div>
            <div>
              <h1 className={`text-xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>FarmConnect</h1>
              <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>Buyer Portal</p>
            </div>
          </div>
        </div>

        {/* User Profile Summary */}
        <div className={`p-4 border-b ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
          <div className={`flex items-center space-x-3 p-3 ${darkMode ? 'bg-blue-900/20' : 'bg-blue-50'} rounded-lg`}>
            <div className="w-10 h-10 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full flex items-center justify-center">
              <User className="h-5 w-5 text-white" />
            </div>
            <div className="flex-1 min-w-0">
              <p className={`text-sm font-medium ${darkMode ? 'text-white' : 'text-gray-900'} truncate`}>
                {userProfile.first_name} {userProfile.last_name}
              </p>
              <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'} truncate`}>{userProfile.email}</p>
              <div className="flex items-center space-x-1 mt-1">
                <Badge variant="secondary" className={`text-xs ${darkMode ? 'bg-green-900 text-green-300' : 'bg-green-100 text-green-800'}`}>
                  {userProfile.user_type === 'business' ? 'Business' : 'Individual'}
                </Badge>
              </div>
            </div>
          </div>
        </div>

        {/* Navigation Menu */}
        <nav className="flex-1 p-4 space-y-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
                  activeTab === item.id
                    ? darkMode
                      ? 'bg-blue-900/30 text-blue-300 border border-blue-800'
                      : 'bg-blue-100 text-blue-700 border border-blue-200'
                    : darkMode
                    ? 'text-gray-300 hover:bg-gray-700 hover:text-white'
                    : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="flex-1 text-left">{item.label}</span>
                {item.badge > 0 && (
                  <Badge variant="secondary" className="bg-blue-500 text-white text-xs">
                    {item.badge}
                  </Badge>
                )}
              </button>
            );
          })}
        </nav>

        {/* Bottom Actions */}
        <div className={`p-4 border-t ${darkMode ? 'border-gray-700' : 'border-gray-200'} space-y-2`}>
          <button
            onClick={() => setShowWalletModal(true)}
            className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium ${
              darkMode ? 'text-green-400 hover:bg-green-900/20' : 'text-green-600 hover:bg-green-50'
            } transition-colors`}
          >
            <Wallet className="h-4 w-4" />
            <span>Add Funds</span>
          </button>
          <button
            onClick={() => startEditingProfile()}
            className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium ${
              darkMode ? 'text-gray-300 hover:bg-gray-700' : 'text-gray-700 hover:bg-gray-100'
            } transition-colors`}
          >
            <UserCircle className="h-4 w-4" />
            <span>My Profile</span>
          </button>
          <button
            onClick={handleLogout}
            className={`w-full flex items-center space-x-3 px-3 py-2 rounded-lg text-sm font-medium ${
              darkMode ? 'text-red-400 hover:bg-red-900/20' : 'text-red-600 hover:bg-red-50'
            } transition-colors`}
          >
            <LogOut className="h-4 w-4" />
            <span>Logout</span>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Header */}
        <header className={`${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} shadow-sm border-b transition-colors duration-300`}>
          <div className="flex items-center justify-between px-6 py-4">
            <div>
              <h1 className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'} capitalize`}>
                {activeTab === 'dashboard' ? 'Dashboard Overview' :
                 activeTab === 'marketplace' ? 'Farmers Marketplace' :
                 activeTab === 'cart' ? 'Shopping Cart' :
                 activeTab === 'orders' ? 'Order History' :
                 activeTab === 'favorites' ? 'Saved Items' :
                 activeTab === 'settings' ? 'Settings' : 'My Profile'}
              </h1>
              <p className={`${darkMode ? 'text-gray-400' : 'text-gray-600'} mt-1`}>
                {activeTab === 'dashboard' ? 'Welcome back! Here\'s your farming journey summary' :
                 activeTab === 'marketplace' ? 'Discover fresh produce from local farmers' :
                 activeTab === 'cart' ? 'Review and checkout your selected items' :
                 activeTab === 'orders' ? 'Track and manage your purchases' :
                 activeTab === 'favorites' ? 'Your saved farmers and products' :
                 activeTab === 'settings' ? 'Customize your app experience' : 'Manage your account and preferences'}
              </p>
            </div>

            <div className="flex items-center space-x-4">
              {/* Wallet Balance */}
              <button
                onClick={() => setShowWalletModal(true)}
                className={`flex items-center space-x-2 px-3 py-2 rounded-lg ${
                  darkMode ? 'bg-green-900/30 text-green-400 hover:bg-green-900/50' : 'bg-green-100 text-green-700 hover:bg-green-200'
                } transition-colors`}
              >
                <Wallet className="h-4 w-4" />
                <span className="font-semibold">{formatCurrency(walletBalance)}</span>
              </button>

              {/* Theme Toggle */}
              <button
                onClick={toggleDarkMode}
                className={`p-2 ${darkMode ? 'text-gray-400 hover:text-white hover:bg-gray-700' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'} rounded-lg transition-colors`}
                title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
              >
                {darkMode ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              </button>

              {/* Notifications */}
              <div className="relative">
                <button
                  onClick={() => setShowNotifications(!showNotifications)}
                  className={`p-2 ${darkMode ? 'text-gray-400 hover:text-white hover:bg-gray-700' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'} rounded-lg transition-colors`}
                >
                  <Bell className="h-5 w-5" />
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </button>

                {/* Notifications Dropdown */}
                {showNotifications && (
                  <div className={`absolute right-0 mt-2 w-80 ${darkMode ? 'bg-gray-800 border-gray-700' : 'bg-white border-gray-200'} rounded-lg shadow-xl border z-50`}>
                    <div className={`p-4 border-b ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
                      <div className="flex justify-between items-center">
                        <h3 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Notifications</h3>
                        {unreadNotificationsCount > 0 && (
                          <button
                            onClick={markAllNotificationsAsRead}
                            className="text-sm text-blue-600 dark:text-blue-400 hover:underline"
                          >
                            Mark all as read
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {notificationsList.length === 0 ? (
                        <div className="p-4 text-center text-gray-500 dark:text-gray-400">
                          <Bell className="h-8 w-8 mx-auto mb-2 opacity-50" />
                          <p>No notifications</p>
                        </div>
                      ) : (
                        notificationsList.map((notification) => {
                          const Icon = notification.icon;
                          return (
                            <div
                              key={notification.id}
                              className={`p-4 border-b ${darkMode ? 'border-gray-700 hover:bg-gray-700' : 'border-gray-100 hover:bg-gray-50'} cursor-pointer ${
                                !notification.read ? darkMode ? 'bg-blue-900/20' : 'bg-blue-50' : ''
                              }`}
                              onClick={() => markNotificationAsRead(notification.id)}
                            >
                              <div className="flex items-start space-x-3">
                                <div className={`p-2 rounded-full ${
                                  notification.type === 'success' ?
                                    darkMode ? 'bg-green-900/30 text-green-400' : 'bg-green-100 text-green-600' :
                                  notification.type === 'promotion' ?
                                    darkMode ? 'bg-purple-900/30 text-purple-400' : 'bg-purple-100 text-purple-600' :
                                  darkMode ? 'bg-blue-900/30 text-blue-400' : 'bg-blue-100 text-blue-600'
                                }`}>
                                  <Icon className="h-4 w-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className={`font-medium text-sm ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                                    {notification.title}
                                  </p>
                                  <p className={`text-sm mt-1 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>
                                    {notification.message}
                                  </p>
                                  <p className={`text-xs mt-1 ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                                    {notification.time}
                                  </p>
                                </div>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteNotification(notification.id);
                                  }}
                                  className="text-gray-400 hover:text-red-500 transition-colors"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Cart */}
              <button
                onClick={() => setActiveTab('cart')}
                className={`p-2 ${darkMode ? 'text-gray-400 hover:text-white hover:bg-gray-700' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'} rounded-lg transition-colors`}
              >
                <ShoppingBag className="h-5 w-5" />
                {cartItems.length > 0 && (
                  <span className="absolute -top-1 -right-1 bg-green-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {cartItems.length}
                  </span>
                )}
              </button>

              {/* Profile Quick Action */}
              <button
                onClick={() => startEditingProfile()}
                className={`flex items-center space-x-3 p-2 ${darkMode ? 'hover:bg-gray-700' : 'hover:bg-gray-100'} rounded-lg transition-colors`}
              >
                <div className="w-8 h-8 bg-gradient-to-r from-blue-500 to-indigo-600 rounded-full flex items-center justify-center">
                  <User className="h-4 w-4 text-white" />
                </div>
                <div className="text-left hidden md:block">
                  <p className={`text-sm font-medium ${darkMode ? 'text-white' : 'text-gray-900'}`}>{userProfile.first_name}</p>
                  <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>{userProfile.user_type === 'business' ? 'Business' : 'Individual'}</p>
                </div>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className={`flex-1 overflow-auto p-6 transition-colors duration-300 ${darkMode ? 'bg-gray-900' : 'bg-gray-50'}`}>
          {/* Only show error if it's a real network error, not just empty data */}
          {error && error.includes('Failed to load data') && (
            <div className={`mb-6 p-4 border rounded-lg ${darkMode ? 'bg-red-900/20 border-red-800' : 'bg-red-50 border-red-200'}`}>
              <p className={darkMode ? 'text-red-400' : 'text-red-700'}>{error}</p>
            </div>
          )}

          {/* Dashboard Overview */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Welcome Banner */}
              <Card className="bg-gradient-to-r from-blue-500 to-indigo-600 text-white border-0">
                <CardContent className="p-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-2xl font-bold mb-2">Welcome back, {userProfile.first_name}! 👋</h2>
                      <p className="text-blue-100 opacity-90">
                        {orders.length === 0
                          ? "Ready to explore fresh farm produce? Make your first order today!"
                          : `You have ${orders.length} order${orders.length === 1 ? '' : 's'} with us. Keep supporting local farmers!`
                        }
                      </p>
                    </div>
                    <div className="hidden md:block">
                      <div className="bg-white/20 rounded-lg p-4 text-center">
                        <p className="text-sm opacity-90">Wallet Balance</p>
                        <p className="text-xl font-bold mt-2">{formatCurrency(walletBalance)}</p>
                        <Button
                          onClick={() => setShowWalletModal(true)}
                          className="mt-2 bg-white text-blue-600 hover:bg-blue-50 text-xs"
                          size="sm"
                        >
                          <Plus className="h-3 w-3 mr-1" />
                          Add Funds
                        </Button>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Stats Cards */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {/* Wallet Balance Card - Clickable */}
                <Card
                  className={`cursor-pointer transition-all hover:scale-105 ${
                    darkMode ? 'bg-gradient-to-br from-green-900 to-emerald-900 border-green-700' : 'bg-gradient-to-br from-green-50 to-emerald-50 border-green-200'
                  } border-2`}
                  onClick={() => setShowWalletModal(true)}
                >
                  <CardContent className="p-6">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className={`text-sm font-medium ${darkMode ? 'text-green-300' : 'text-green-700'}`}>Wallet Balance</p>
                        <p className={`text-2xl font-bold mt-2 ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                          {formatCurrency(walletBalance)}
                        </p>
                        <p className={`text-xs mt-1 ${darkMode ? 'text-green-400' : 'text-green-600'}`}>
                          Click to manage funds
                        </p>
                      </div>
                      <Wallet className={`h-8 w-8 ${darkMode ? 'text-green-400' : 'text-green-600'}`} />
                    </div>
                  </CardContent>
                </Card>

                <StatsCard
                  title="Total Spent"
                  value={formatCurrency(analytics?.total_spent || 0)}
                  change={analytics?.total_spent > 0 ? "+12%" : "0%"}
                  changeType={analytics?.total_spent > 0 ? "positive" : "neutral"}
                  icon={CreditCard}
                  description="Lifetime spending"
                />
                <StatsCard
                  title="Total Orders"
                  value={(analytics?.total_orders || 0).toString()}
                  change={analytics?.total_orders > 0 ? "+5%" : "0%"}
                  changeType={analytics?.total_orders > 0 ? "positive" : "neutral"}
                  icon={Package}
                  description="Completed purchases"
                />
                <StatsCard
                  title="Cart Items"
                  value={cartItems.length.toString()}
                  change="0"
                  changeType="neutral"
                  icon={ShoppingCart}
                  description="Ready to checkout"
                />
              </div>

              {/* Recent Orders */}
              <Card className={`${darkMode ? 'bg-gray-800 border-blue-900' : 'bg-white border-blue-100'}`}>
                <CardHeader>
                  <CardTitle className={`flex items-center ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                    <Package className="h-5 w-5 text-blue-600 dark:text-blue-400 mr-2" />
                    Recent Orders
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {orders.length === 0 ? (
                    <div className="text-center py-8">
                      <Package className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                      <p className={darkMode ? 'text-gray-400' : 'text-gray-500'}>No orders yet</p>
                      <p className={darkMode ? 'text-gray-500' : 'text-gray-400'} style={{fontSize: '0.875rem'}}>Your orders will appear here after you make purchases</p>
                      <Button
                        onClick={() => setActiveTab('marketplace')}
                        className="mt-4 bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600"
                      >
                        <ShoppingBag className="h-4 w-4 mr-2" />
                        Start Shopping
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {orders.slice(0, 5).map((order) => (
                        <div key={order.id} className={`flex items-center justify-between p-4 border rounded-lg ${darkMode ? 'border-blue-900 bg-blue-900/20' : 'border-blue-100 bg-blue-50/50'}`}>
                          <div>
                            <p className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Order #{order.order_number}</p>
                            <p className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>{formatDate(order.created_at)}</p>
                          </div>
                          <div className="text-right">
                            <p className={`font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(order.total_amount)}</p>
                            <Badge className={getStatusColor(order.status)}>
                              {order.status?.charAt(0).toUpperCase() + order.status?.slice(1)}
                            </Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Marketplace Tab - Content remains the same */}
          {activeTab === 'marketplace' && (
            <div className="space-y-6">
              {/* Search and Filters */}
              <Card className={`${darkMode ? 'bg-gray-800 border-blue-900' : 'bg-white border-blue-100'}`}>
                <CardContent className="pt-6">
                  <div className="flex flex-col lg:flex-row gap-4">
                    <div className="flex-1">
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
                        <Input
                          placeholder="Search for fresh produce, farmers, or categories..."
                          value={searchTerm}
                          onChange={(e) => setSearchTerm(e.target.value)}
                          className={`pl-10 ${darkMode ? 'border-blue-800 bg-gray-700 text-white focus:border-blue-400' : 'border-blue-200 focus:border-blue-500'}`}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <select
                        value={sortBy}
                        onChange={(e) => setSortBy(e.target.value)}
                        className={`px-3 py-2 border rounded-lg text-sm focus:border-blue-500 dark:focus:border-blue-400 ${
                          darkMode ? 'border-blue-800 bg-gray-700 text-white' : 'border-blue-200'
                        }`}
                      >
                        <option value="name">Sort by Name</option>
                        <option value="price-low">Price: Low to High</option>
                        <option value="price-high">Price: High to Low</option>
                        <option value="rating">Highest Rated</option>
                      </select>

                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setShowFilters(!showFilters)}
                        className={darkMode ? "border-blue-800 text-blue-400 hover:bg-blue-900/20" : "border-blue-200 text-blue-600 hover:bg-blue-50"}
                      >
                        <Filter className="h-3 w-3 mr-1" />
                        Filters
                      </Button>

                      {categories.map((category) => (
                        <Button
                          key={category}
                          variant={selectedCategory === category ? "default" : "outline"}
                          size="sm"
                          onClick={() => setSelectedCategory(category)}
                          className={
                            selectedCategory === category
                              ? "bg-blue-600 hover:bg-blue-700"
                              : darkMode
                              ? "border-blue-800 text-blue-400 hover:bg-blue-900/20"
                              : "border-blue-200 text-blue-600 hover:bg-blue-50"
                          }
                        >
                          {category.charAt(0).toUpperCase() + category.slice(1)}
                        </Button>
                      ))}
                    </div>
                  </div>

                  {/* Advanced Filters */}
                  {showFilters && (
                    <div className={`mt-4 p-4 rounded-lg border ${
                      darkMode ? 'bg-gray-700 border-gray-600' : 'bg-gray-50 border-gray-200'
                    }`}>
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        <div>
                          <label className={`block text-sm font-medium mb-2 ${
                            darkMode ? 'text-gray-300' : 'text-gray-700'
                          }`}>
                            Price Range: ₦{priceRange[0]} - ₦{priceRange[1]}
                          </label>
                          <div className="flex items-center space-x-4">
                            <Input
                              type="number"
                              placeholder="Min"
                              value={priceRange[0]}
                              onChange={(e) => setPriceRange([parseInt(e.target.value) || 0, priceRange[1]])}
                              className={`w-24 ${darkMode ? 'bg-gray-600 text-white' : ''}`}
                            />
                            <span className={darkMode ? 'text-gray-400' : 'text-gray-500'}>to</span>
                            <Input
                              type="number"
                              placeholder="Max"
                              value={priceRange[1]}
                              onChange={(e) => setPriceRange([priceRange[0], parseInt(e.target.value) || 10000])}
                              className={`w-24 ${darkMode ? 'bg-gray-600 text-white' : ''}`}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Product Grid */}
              <Card className={`${darkMode ? 'bg-gray-800 border-blue-900' : 'bg-white border-blue-100'}`}>
                <CardHeader>
                  <CardTitle className={`flex items-center justify-between ${
                    darkMode ? 'text-white' : 'text-gray-900'
                  }`}>
                    <div className="flex items-center">
                      <Leaf className="h-5 w-5 text-green-600 dark:text-green-400 mr-2" />
                      Available Products ({filteredProducts.length})
                      {searchTerm && (
                        <span className={`ml-2 text-sm ${
                          darkMode ? 'text-gray-400' : 'text-gray-500'
                        }`}>
                          for "{searchTerm}"
                        </span>
                      )}
                    </div>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {filteredProducts.length === 0 ? (
                    <div className="text-center py-12">
                      <Package className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                      <p className={darkMode ? 'text-gray-400' : 'text-gray-500'} style={{fontSize: '1.125rem'}}>
                        {products.length === 0 ? 'No products available' : 'No products found'}
                      </p>
                      <p className={darkMode ? 'text-gray-500' : 'text-gray-400'}>
                        {products.length === 0
                          ? 'Farmers haven\'t added any products yet'
                          : 'Try adjusting your search or filters'
                        }
                      </p>
                      <Button
                        onClick={() => {
                          setSearchTerm('');
                          setSelectedCategory('all');
                          setPriceRange([0, 10000]);
                        }}
                        className="mt-4 bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600"
                      >
                        Clear Filters
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {filteredProducts.map((product) => {
                        const cartQuantity = getCartItemQuantity(product.id);
                        const isFavorite = favorites.includes(product.id);

                        return (
                          <div key={product.id} className={`group border rounded-xl p-4 hover:shadow-lg transition-all duration-200 ${
                            darkMode ? 'border-blue-900 bg-gray-800' : 'border-blue-100 bg-white'
                          }`}>
                            <div className="relative mb-4">
                              <img
                                src={product.images?.[0] || '/api/placeholder/300/200?text=Product+Image'}
                                alt={product.name}
                                className="w-full h-48 object-cover rounded-lg cursor-pointer"
                                onClick={() => openProductModal(product)}
                              />
                              <div className="absolute top-2 right-2 flex space-x-1">
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className={darkMode ? "bg-gray-800/90 hover:bg-gray-800" : "bg-white/90 hover:bg-white"}
                                  onClick={() => toggleFavorite(product.id)}
                                >
                                  <Heart className={`h-4 w-4 ${isFavorite ? 'fill-red-500 text-red-500' : darkMode ? 'text-gray-400' : 'text-gray-600'}`} />
                                </Button>
                              </div>
                              {product.rating && (
                                <Badge className={`absolute top-2 left-2 ${
                                  darkMode ? 'bg-yellow-900 text-yellow-300 border-yellow-800' : 'bg-yellow-100 text-yellow-800 border-yellow-200'
                                }`}>
                                  <Star className="h-3 w-3 fill-current mr-1" />
                                  {product.rating}
                                </Badge>
                              )}
                            </div>

                            <div className="space-y-3">
                              <div>
                                <h3 className={`font-semibold text-lg cursor-pointer hover:text-blue-600 dark:hover:text-blue-400 ${
                                  darkMode ? 'text-white' : 'text-gray-900'
                                }`}
                                    onClick={() => openProductModal(product)}>
                                  {product.name}
                                </h3>
                                <p className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>{product.category}</p>
                                <div className="flex items-center space-x-2 mt-1">
                                  <MapPin className="h-3 w-3 text-gray-400" />
                                  <span className={`text-xs ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>
                                    {product.farmer?.farm_name || product.farmer_name || 'Local Farm'}
                                  </span>
                                </div>
                              </div>

                              <p className={`text-sm line-clamp-2 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>{product.description}</p>

                              <div className="flex justify-between items-center">
                                <div>
                                  <span className="text-xl font-bold text-blue-600 dark:text-blue-400">
                                    {formatCurrency(product.price)}
                                  </span>
                                  <span className={`text-sm ${darkMode ? 'text-gray-500' : 'text-gray-400'}`}>/{product.unit}</span>
                                </div>
                                <span className={`text-sm font-medium ${
                                  product.stock_quantity > 10
                                    ? darkMode ? 'text-green-400' : 'text-green-600'
                                    : darkMode ? 'text-orange-400' : 'text-orange-600'
                                }`}>
                                  {product.stock_quantity} {product.unit}s available
                                </span>
                              </div>

                              <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-700">
                                {cartQuantity > 0 ? (
                                  <div className="flex items-center space-x-2">
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => handleUpdateQuantity(product.id, cartQuantity - 1)}
                                      className={darkMode ? "w-8 h-8 p-0 border-blue-800" : "w-8 h-8 p-0 border-blue-200"}
                                    >
                                      <Minus className="h-3 w-3" />
                                    </Button>
                                    <span className="font-semibold w-8 text-center text-blue-600 dark:text-blue-400">{cartQuantity}</span>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() => handleUpdateQuantity(product.id, cartQuantity + 1)}
                                      className={darkMode ? "w-8 h-8 p-0 border-blue-800" : "w-8 h-8 p-0 border-blue-200"}
                                    >
                                      <Plus className="h-3 w-3" />
                                    </Button>
                                  </div>
                                ) : (
                                  <Button
                                    size="sm"
                                    onClick={() => handleAddToCart(product, 1)}
                                    className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600 text-white"
                                    disabled={!product.is_available || product.stock_quantity === 0}
                                  >
                                    <Plus className="h-3 w-3 mr-1" />
                                    {!product.is_available || product.stock_quantity === 0 ? 'Out of Stock' : 'Add to Cart'}
                                  </Button>
                                )}

                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className={darkMode ? "text-gray-400 hover:text-blue-400" : "text-gray-600 hover:text-blue-600"}
                                  onClick={() => openProductModal(product)}
                                >
                                  <Eye className="h-3 w-3 mr-1" />
                                  Details
                                </Button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Cart Tab */}
          {activeTab === 'cart' && (
            <div className="space-y-6">
              <Card className={`${darkMode ? 'bg-gray-800 border-blue-900' : 'bg-white border-blue-100'}`}>
                <CardHeader>
                  <CardTitle className={`flex items-center justify-between ${
                    darkMode ? 'text-white' : 'text-gray-900'
                  }`}>
                    <div className="flex items-center">
                      <ShoppingCart className="h-5 w-5 text-blue-600 dark:text-blue-400 mr-2" />
                      Shopping Cart ({cartItems.length} items)
                    </div>
                    {cartItems.length > 0 && (
                      <Button
                        onClick={handleCheckout}
                        disabled={paymentLoading}
                        className="bg-green-600 hover:bg-green-700 dark:bg-green-700 dark:hover:bg-green-600 text-white"
                      >
                        {paymentLoading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                            Processing...
                          </>
                        ) : (
                          <>
                            <CreditCard className="h-4 w-4 mr-2" />
                            Checkout - {formatCurrency(getTotalCartValue())}
                          </>
                        )}
                      </Button>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {cartItems.length === 0 ? (
                    <div className="text-center py-12">
                      <ShoppingCart className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                      <p className={darkMode ? 'text-gray-400' : 'text-gray-500'} style={{fontSize: '1.125rem'}}>Your cart is empty</p>
                      <p className={darkMode ? 'text-gray-500' : 'text-gray-400'}>Add some fresh products from the marketplace</p>
                      <Button
                        onClick={() => setActiveTab('marketplace')}
                        className="mt-4 bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600"
                      >
                        <ShoppingBag className="h-4 w-4 mr-2" />
                        Browse Marketplace
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-6">
                      {/* Cart Items */}
                      <div className="space-y-4">
                        {cartItems.map((item) => (
                          <div key={item.product_id} className={`flex items-center justify-between p-4 border rounded-lg ${
                            darkMode ? 'border-blue-900 bg-gray-800' : 'border-blue-100 bg-white'
                          }`}>
                            <div className="flex items-center space-x-4">
                              <img
                                src={item.images?.[0] || '/api/placeholder/80/80'}
                                alt={item.product_name}
                                className="w-16 h-16 object-cover rounded-lg"
                              />
                              <div>
                                <h3 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{item.product_name}</h3>
                                <p className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>{item.farmer_name}</p>
                                <p className="text-blue-600 dark:text-blue-400 font-semibold">{formatCurrency(item.price)}/{item.unit}</p>
                                <p className={`text-xs ${darkMode ? 'text-gray-500' : 'text-gray-500'}`}>
                                  Max: {item.stock_quantity} available
                                </p>
                              </div>
                            </div>

                            <div className="flex items-center space-x-4">
                              <div className="flex items-center space-x-2">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleUpdateQuantity(item.product_id, item.quantity - 1)}
                                  className={darkMode ? "w-8 h-8 p-0 border-blue-800" : "w-8 h-8 p-0 border-blue-200"}
                                >
                                  <Minus className="h-3 w-3" />
                                </Button>
                                <span className="font-semibold w-8 text-center text-blue-600 dark:text-blue-400">{item.quantity}</span>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleUpdateQuantity(item.product_id, item.quantity + 1)}
                                  className={darkMode ? "w-8 h-8 p-0 border-blue-800" : "w-8 h-8 p-0 border-blue-200"}
                                  disabled={item.quantity >= item.stock_quantity}
                                >
                                  <Plus className="h-3 w-3" />
                                </Button>
                              </div>

                              <div className="text-right min-w-24">
                                <p className={`font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(item.total)}</p>
                                <p className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>{item.quantity} {item.unit}{item.quantity !== 1 ? 's' : ''}</p>
                              </div>

                              <Button
                                size="sm"
                                variant="ghost"
                                className={darkMode ? "text-red-400 hover:text-red-300 hover:bg-red-900/20" : "text-red-600 hover:text-red-700 hover:bg-red-50"}
                                onClick={() => handleRemoveFromCart(item.product_id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Order Summary */}
                      <div className={`rounded-lg p-6 border ${
                        darkMode ? 'bg-gray-700 border-gray-600' : 'bg-gray-50 border-gray-200'
                      }`}>
                        <h3 className={`text-lg font-semibold mb-4 ${
                          darkMode ? 'text-white' : 'text-gray-900'
                        }`}>Order Summary</h3>
                        <div className="space-y-3">
                          <div className="flex justify-between text-gray-600 dark:text-gray-400">
                            <span>Subtotal</span>
                            <span>{formatCurrency(getTotalCartValue())}</span>
                          </div>
                          <div className="flex justify-between text-gray-600 dark:text-gray-400">
                            <span>Delivery Fee</span>
                            <span>{formatCurrency(1500)}</span>
                          </div>
                          <div className="flex justify-between text-gray-600 dark:text-gray-400">
                            <span>Service Fee</span>
                            <span>{formatCurrency(500)}</span>
                          </div>
                          <div className="border-t border-gray-300 dark:border-gray-600 pt-3">
                            <div className="flex justify-between text-lg font-bold text-gray-900 dark:text-white">
                              <span>Total</span>
                              <span>{formatCurrency(getTotalCartValue() + 2000)}</span>
                            </div>
                          </div>
                        </div>

                        {/* Wallet Info */}
                        <div className={`mt-4 p-4 rounded-lg border ${
                          darkMode ? 'bg-blue-900/20 border-blue-800' : 'bg-blue-50 border-blue-200'
                        }`}>
                          <div className="flex justify-between items-center mb-2">
                            <span className={darkMode ? 'text-blue-300' : 'text-blue-700'}>Wallet Balance:</span>
                            <span className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                              {formatCurrency(walletBalance)}
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <span className={darkMode ? 'text-blue-300' : 'text-blue-700'}>Order Total:</span>
                            <span className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                              {formatCurrency(getTotalCartValue() + 2000)}
                            </span>
                          </div>

                          {walletBalance < (getTotalCartValue() + 2000) && (
                            <div className="mt-2 p-2 bg-red-500/10 border border-red-500/20 rounded text-center">
                              <p className="text-red-500 text-sm">
                                ❌ Insufficient balance! Need additional {formatCurrency((getTotalCartValue() + 2000) - walletBalance)}
                              </p>
                              <Button
                                onClick={() => setShowWalletModal(true)}
                                variant="outline"
                                size="sm"
                                className="mt-2 border-red-500 text-red-500 hover:bg-red-500 hover:text-white"
                              >
                                <Wallet className="h-3 w-3 mr-1" />
                                Add Funds
                              </Button>
                            </div>
                          )}
                        </div>

                        <div className="mt-6 space-y-4">
                          <Button
                            onClick={handleCheckout}
                            disabled={paymentLoading || walletBalance < (getTotalCartValue() + 2000)}
                            className="w-full bg-green-600 hover:bg-green-700 dark:bg-green-700 dark:hover:bg-green-600 text-white py-3 text-lg disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {paymentLoading ? (
                              <>
                                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                                Processing Order...
                              </>
                            ) : (
                              <>
                                <CreditCard className="h-5 w-5 mr-2" />
                                Proceed to Checkout - {formatCurrency(getTotalCartValue() + 2000)}
                              </>
                            )}
                          </Button>

                          <Button
                            onClick={() => setActiveTab('marketplace')}
                            variant="outline"
                            className={darkMode ? "w-full border-blue-800 text-blue-400 hover:bg-blue-900/20" : "w-full border-blue-200 text-blue-600 hover:bg-blue-50"}
                          >
                            <Plus className="h-4 w-4 mr-2" />
                            Continue Shopping
                          </Button>
                        </div>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Orders Tab - Content remains the same */}
          {activeTab === 'orders' && (
            <div className="space-y-6">
              <Card className={`${darkMode ? 'bg-gray-800 border-blue-900' : 'bg-white border-blue-100'}`}>
                <CardHeader>
                  <CardTitle className={`flex items-center ${
                    darkMode ? 'text-white' : 'text-gray-900'
                  }`}>
                    <Package className="h-5 w-5 text-blue-600 dark:text-blue-400 mr-2" />
                    Order History ({orders.length} orders)
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {orders.length === 0 ? (
                    <div className="text-center py-12">
                      <Package className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                      <p className={darkMode ? 'text-gray-400' : 'text-gray-500'} style={{fontSize: '1.125rem'}}>No orders yet</p>
                      <p className={darkMode ? 'text-gray-500' : 'text-gray-400'}>Your order history will appear here</p>
                      <Button
                        onClick={() => setActiveTab('marketplace')}
                        className="mt-4 bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600"
                      >
                        <ShoppingBag className="h-4 w-4 mr-2" />
                        Start Shopping
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {orders.map((order) => (
                        <div key={order.id} className={`border rounded-lg p-6 ${
                          darkMode ? 'border-blue-900 bg-gray-800' : 'border-blue-100 bg-white'
                        }`}>
                          <div className="flex justify-between items-start mb-4">
                            <div>
                              <h3 className={`font-semibold text-lg ${
                                darkMode ? 'text-white' : 'text-gray-900'
                              }`}>Order #{order.order_number}</h3>
                              <p className={darkMode ? 'text-gray-400' : 'text-gray-600'}>Placed on {formatDate(order.created_at)}</p>
                            </div>
                            <div className="text-right">
                              <p className={`font-bold text-lg ${
                                darkMode ? 'text-white' : 'text-gray-900'
                              }`}>{formatCurrency(order.total_amount)}</p>
                              <Badge className={`${getStatusColor(order.status)} text-sm`}>
                                {order.status?.charAt(0).toUpperCase() + order.status?.slice(1)}
                              </Badge>
                            </div>
                          </div>

                          <div className="border-t border-gray-200 dark:border-gray-700 pt-4">
                            <h4 className={`font-medium mb-3 ${
                              darkMode ? 'text-white' : 'text-gray-900'
                            }`}>Order Items:</h4>
                            <div className="space-y-3">
                              {order.items?.map((item, index) => (
                                <div key={index} className="flex justify-between items-center py-2">
                                  <div className="flex items-center space-x-3">
                                    <img
                                      src={item.product_image || '/api/placeholder/60/60'}
                                      alt={item.product_name}
                                      className="w-12 h-12 object-cover rounded-lg"
                                    />
                                    <div>
                                      <p className={`font-medium ${
                                        darkMode ? 'text-white' : 'text-gray-900'
                                      }`}>{item.product_name}</p>
                                      <p className={`text-sm ${
                                        darkMode ? 'text-gray-400' : 'text-gray-600'
                                      }`}>Quantity: {item.quantity} {item.unit}</p>
                                    </div>
                                  </div>
                                  <p className={`font-semibold ${
                                    darkMode ? 'text-white' : 'text-gray-900'
                                  }`}>{formatCurrency(item.price * item.quantity)}</p>
                                </div>
                              ))}
                            </div>
                          </div>

                          {order.delivery_address && (
                            <div className="border-t border-gray-200 dark:border-gray-700 pt-4 mt-4">
                              <div className="flex items-center space-x-2 text-gray-600 dark:text-gray-400">
                                <MapPin className="h-4 w-4" />
                                <span className="text-sm">{order.delivery_address}</span>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Favorites Tab - Content remains the same */}
          {activeTab === 'favorites' && (
            <div className="space-y-6">
              <Card className={`${darkMode ? 'bg-gray-800 border-blue-900' : 'bg-white border-blue-100'}`}>
                <CardHeader>
                  <CardTitle className={`flex items-center ${
                    darkMode ? 'text-white' : 'text-gray-900'
                  }`}>
                    <Heart className="h-5 w-5 text-red-500 mr-2" />
                    Saved Items ({favorites.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {favorites.length === 0 ? (
                    <div className="text-center py-12">
                      <Heart className="h-16 w-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                      <p className={darkMode ? 'text-gray-400' : 'text-gray-500'} style={{fontSize: '1.125rem'}}>No saved items</p>
                      <p className={darkMode ? 'text-gray-500' : 'text-gray-400'}>Products you save will appear here</p>
                      <Button
                        onClick={() => setActiveTab('marketplace')}
                        className="mt-4 bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600"
                      >
                        <ShoppingBag className="h-4 w-4 mr-2" />
                        Browse Products
                      </Button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                      {products
                        .filter(product => favorites.includes(product.id))
                        .map((product) => {
                          const cartQuantity = getCartItemQuantity(product.id);

                          return (
                            <div key={product.id} className={`border rounded-xl p-4 ${
                              darkMode ? 'border-blue-900 bg-gray-800' : 'border-blue-100 bg-white'
                            }`}>
                              <div className="relative mb-4">
                                <img
                                  src={product.images?.[0] || '/api/placeholder/300/200'}
                                  alt={product.name}
                                  className="w-full h-48 object-cover rounded-lg"
                                />
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  className={darkMode ? "absolute top-2 right-2 bg-gray-800/90 hover:bg-gray-800" : "absolute top-2 right-2 bg-white/90 hover:bg-white"}
                                  onClick={() => toggleFavorite(product.id)}
                                >
                                  <Heart className="h-4 w-4 fill-red-500 text-red-500" />
                                </Button>
                              </div>

                              <div className="space-y-3">
                                <div>
                                  <h3 className={`font-semibold text-lg ${
                                    darkMode ? 'text-white' : 'text-gray-900'
                                  }`}>{product.name}</h3>
                                  <p className={`text-sm ${
                                    darkMode ? 'text-gray-400' : 'text-gray-600'
                                  }`}>{product.category}</p>
                                </div>

                                <p className={`text-sm line-clamp-2 ${
                                  darkMode ? 'text-gray-400' : 'text-gray-600'
                                }`}>{product.description}</p>

                                <div className="flex justify-between items-center">
                                  <span className="text-xl font-bold text-blue-600 dark:text-blue-400">
                                    {formatCurrency(product.price)}/{product.unit}
                                  </span>
                                  <span className={`text-sm font-medium ${
                                    product.stock_quantity > 10
                                      ? darkMode ? 'text-green-400' : 'text-green-600'
                                      : darkMode ? 'text-orange-400' : 'text-orange-600'
                                  }`}>
                                    {product.stock_quantity} available
                                  </span>
                                </div>

                                <div className="flex items-center justify-between pt-3 border-t border-gray-100 dark:border-gray-700">
                                  {cartQuantity > 0 ? (
                                    <div className="flex items-center space-x-2">
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => handleUpdateQuantity(product.id, cartQuantity - 1)}
                                        className={darkMode ? "w-8 h-8 p-0 border-blue-800" : "w-8 h-8 p-0 border-blue-200"}
                                      >
                                        <Minus className="h-3 w-3" />
                                      </Button>
                                      <span className="font-semibold w-8 text-center text-blue-600 dark:text-blue-400">{cartQuantity}</span>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => handleUpdateQuantity(product.id, cartQuantity + 1)}
                                        className={darkMode ? "w-8 h-8 p-0 border-blue-800" : "w-8 h-8 p-0 border-blue-200"}
                                        disabled={cartQuantity >= product.stock_quantity}
                                      >
                                        <Plus className="h-3 w-3" />
                                      </Button>
                                    </div>
                                  ) : (
                                    <Button
                                      size="sm"
                                      onClick={() => handleAddToCart(product, 1)}
                                      className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600 text-white"
                                      disabled={!product.is_available || product.stock_quantity === 0}
                                    >
                                      <Plus className="h-3 w-3 mr-1" />
                                      {!product.is_available || product.stock_quantity === 0 ? 'Out of Stock' : 'Add to Cart'}
                                    </Button>
                                  )}

                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className={darkMode ? "text-gray-400 hover:text-blue-400" : "text-gray-600 hover:text-blue-600"}
                                    onClick={() => openProductModal(product)}
                                  >
                                    <Eye className="h-3 w-3 mr-1" />
                                    Details
                                  </Button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          )}

          {/* Settings Tab - Content remains the same */}
          {activeTab === 'settings' && (
            <div className="space-y-6">
              <Card className={`${darkMode ? 'bg-gray-800 border-blue-900' : 'bg-white border-blue-100'}`}>
                <CardHeader>
                  <CardTitle className={`flex items-center ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                    <Settings className="h-5 w-5 text-blue-600 dark:text-blue-400 mr-2" />
                    Account Settings
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-6">
                  {/* Personal Information */}
                  <div>
                    <h3 className={`text-lg font-semibold mb-4 ${darkMode ? 'text-white' : 'text-gray-900'}`}>Personal Information</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          First Name
                        </label>
                        <Input
                          value={settingsForm.firstName}
                          onChange={(e) => setSettingsForm({...settingsForm, firstName: e.target.value})}
                          className={darkMode ? 'bg-gray-700 border-gray-600 text-white' : ''}
                        />
                      </div>
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          Last Name
                        </label>
                        <Input
                          value={settingsForm.lastName}
                          onChange={(e) => setSettingsForm({...settingsForm, lastName: e.target.value})}
                          className={darkMode ? 'bg-gray-700 border-gray-600 text-white' : ''}
                        />
                      </div>
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          Email
                        </label>
                        <Input
                          type="email"
                          value={settingsForm.email}
                          onChange={(e) => setSettingsForm({...settingsForm, email: e.target.value})}
                          className={darkMode ? 'bg-gray-700 border-gray-600 text-white' : ''}
                        />
                      </div>
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          Phone
                        </label>
                        <Input
                          value={settingsForm.phone}
                          onChange={(e) => setSettingsForm({...settingsForm, phone: e.target.value})}
                          className={darkMode ? 'bg-gray-700 border-gray-600 text-white' : ''}
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          Address
                        </label>
                        <Input
                          value={settingsForm.address}
                          onChange={(e) => setSettingsForm({...settingsForm, address: e.target.value})}
                          className={darkMode ? 'bg-gray-700 border-gray-600 text-white' : ''}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Notification Settings */}
                  <div>
                    <h3 className={`text-lg font-semibold mb-4 ${darkMode ? 'text-white' : 'text-gray-900'}`}>Notification Preferences</h3>
                    <div className="space-y-3">
                      {Object.entries(notifications).map(([key, value]) => (
                        <div key={key} className="flex items-center justify-between">
                          <label className={`flex items-center space-x-3 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                            <span className="capitalize">
                              {key.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase())}
                            </span>
                          </label>
                          <Button
                            variant={value ? "default" : "outline"}
                            size="sm"
                            onClick={() => handleNotificationToggle(key)}
                            className={value
                              ? "bg-blue-600 hover:bg-blue-700"
                              : darkMode
                                ? "border-blue-800 text-blue-400 hover:bg-blue-900/20"
                                : "border-blue-200 text-blue-600 hover:bg-blue-50"
                            }
                          >
                            {value ? 'On' : 'Off'}
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Language Settings */}
                  <div>
                    <h3 className={`text-lg font-semibold mb-4 ${darkMode ? 'text-white' : 'text-gray-900'}`}>Language & Region</h3>
                    <select
                      value={language}
                      onChange={(e) => handleLanguageChange(e.target.value)}
                      className={`w-full p-3 border rounded-lg focus:border-blue-500 ${
                        darkMode ? 'bg-gray-700 border-gray-600 text-white' : 'border-gray-300'
                      }`}
                    >
                      {languages.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-wrap gap-4 pt-4">
                    <Button
                      onClick={handleSettingsUpdate}
                      className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600"
                    >
                      <CheckCircle className="h-4 w-4 mr-2" />
                      Save Changes
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleExportData}
                      className={darkMode ? "border-blue-800 text-blue-400 hover:bg-blue-900/20" : "border-blue-200 text-blue-600 hover:bg-blue-50"}
                    >
                      <Download className="h-4 w-4 mr-2" />
                      Export Data
                    </Button>
                    <Button
                      variant="outline"
                      onClick={handleDeleteAccount}
                      className={darkMode ? "border-red-800 text-red-400 hover:bg-red-900/20" : "border-red-200 text-red-600 hover:bg-red-50"}
                    >
                      <Trash2 className="h-4 w-4 mr-2" />
                      Delete Account
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </main>
      </div>

      {/* Product Modal - Content remains the same */}
      {selectedProduct && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className={`max-w-2xl w-full max-h-[90vh] overflow-y-auto rounded-xl ${
            darkMode ? 'bg-gray-800' : 'bg-white'
          }`}>
            <div className="relative">
              <Button
                variant="ghost"
                size="sm"
                onClick={closeProductModal}
                className={`absolute top-4 right-4 z-10 ${
                  darkMode ? 'text-gray-400 hover:text-white hover:bg-gray-700' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
                }`}
              >
                <X className="h-4 w-4" />
              </Button>

              <div className="p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div>
                    <img
                      src={selectedProduct.images?.[0] || '/api/placeholder/400/300'}
                      alt={selectedProduct.name}
                      className="w-full h-64 object-cover rounded-lg"
                    />
                  </div>

                  <div className="space-y-4">
                    <div>
                      <h2 className={`text-2xl font-bold ${
                        darkMode ? 'text-white' : 'text-gray-900'
                      }`}>{selectedProduct.name}</h2>
                      <p className={darkMode ? 'text-gray-400' : 'text-gray-600'}>{selectedProduct.category}</p>
                    </div>

                    <div className="flex items-center space-x-2">
                      <MapPin className="h-4 w-4 text-gray-400" />
                      <span className={darkMode ? 'text-gray-400' : 'text-gray-600'}>
                        From: {selectedProduct.farmer?.farm_name || selectedProduct.farmer_name || 'Local Farm'}
                      </span>
                    </div>

                    <p className={darkMode ? 'text-gray-300' : 'text-gray-700'}>
                      {selectedProduct.description}
                    </p>

                    <div className="space-y-2">
                      <div className="flex justify-between">
                        <span className={darkMode ? 'text-gray-400' : 'text-gray-600'}>Price:</span>
                        <span className="text-xl font-bold text-blue-600 dark:text-blue-400">
                          {formatCurrency(selectedProduct.price)}/{selectedProduct.unit}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className={darkMode ? 'text-gray-400' : 'text-gray-600'}>Available:</span>
                        <span className={`font-medium ${
                          selectedProduct.stock_quantity > 10
                            ? darkMode ? 'text-green-400' : 'text-green-600'
                            : darkMode ? 'text-orange-400' : 'text-orange-600'
                        }`}>
                          {selectedProduct.stock_quantity} {selectedProduct.unit}s
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-4 pt-4">
                      {getCartItemQuantity(selectedProduct.id) > 0 ? (
                        <div className="flex items-center space-x-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleUpdateQuantity(selectedProduct.id, getCartItemQuantity(selectedProduct.id) - 1)}
                            className={darkMode ? "border-blue-800" : "border-blue-200"}
                          >
                            <Minus className="h-3 w-3" />
                          </Button>
                          <span className="font-semibold w-8 text-center text-blue-600 dark:text-blue-400">
                            {getCartItemQuantity(selectedProduct.id)}
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleUpdateQuantity(selectedProduct.id, getCartItemQuantity(selectedProduct.id) + 1)}
                            className={darkMode ? "border-blue-800" : "border-blue-200"}
                            disabled={getCartItemQuantity(selectedProduct.id) >= selectedProduct.stock_quantity}
                          >
                            <Plus className="h-3 w-3" />
                          </Button>
                        </div>
                      ) : (
                        <Button
                          onClick={() => handleAddToCart(selectedProduct, 1)}
                          className="bg-blue-600 hover:bg-blue-700 dark:bg-blue-700 dark:hover:bg-blue-600 text-white"
                          disabled={!selectedProduct.is_available || selectedProduct.stock_quantity === 0}
                        >
                          <Plus className="h-4 w-4 mr-2" />
                          {!selectedProduct.is_available || selectedProduct.stock_quantity === 0 ? 'Out of Stock' : 'Add to Cart'}
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        onClick={() => toggleFavorite(selectedProduct.id)}
                        className={darkMode ? "text-gray-400 hover:text-red-400" : "text-gray-600 hover:text-red-600"}
                      >
                        <Heart className={`h-4 w-4 ${
                          favorites.includes(selectedProduct.id) ? 'fill-red-500 text-red-500' : ''
                        }`} />
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Profile Modal - Content remains the same */}
      {showProfile && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className={`rounded-2xl max-w-md w-full max-h-[90vh] overflow-y-auto ${darkMode ? 'bg-gray-800' : 'bg-white'}`}>
            <div className={`p-6 border-b ${darkMode ? 'border-gray-700' : 'border-gray-200'}`}>
              <div className="flex items-center justify-between">
                <h3 className={`text-lg font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                  {editingProfile ? 'Edit Profile' : 'My Profile'}
                </h3>
                <button
                  onClick={() => {
                    setShowProfile(false);
                    setEditingProfile(false);
                  }}
                  className={darkMode ? "text-gray-400 hover:text-gray-200" : "text-gray-400 hover:text-gray-600"}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="p-6 space-y-6">
              {editingProfile ? (
                <div className="space-y-6">
                  <div className="bg-gradient-to-r from-blue-500 to-blue-600 text-white rounded-xl p-4">
                    <div className="flex items-center space-x-3">
                      <Edit3 className="h-5 w-5" />
                      <div>
                        <h3 className="font-semibold">Edit Your Profile</h3>
                        <p className="text-blue-100 text-sm">Update your information for better experience</p>
                      </div>
                    </div>
                  </div>

                  {/* Personal Information Section */}
                  <div className={`p-4 rounded-xl border ${darkMode ? 'border-gray-700 bg-gray-800' : 'border-blue-100 bg-blue-50'}`}>
                    <h4 className={`text-lg font-semibold mb-4 flex items-center ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                      <User className="h-5 w-5 text-blue-600 mr-2" />
                      Personal Information
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          First Name *
                        </label>
                        <Input
                          value={profileForm.first_name || profileForm.firstName || ''}
                          onChange={(e) => setProfileForm({...profileForm, first_name: e.target.value})}
                          className={darkMode ? "bg-gray-700 text-white border-gray-600" : "border-gray-300"}
                          required
                          placeholder="Enter your first name"
                        />
                      </div>
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          Last Name *
                        </label>
                        <Input
                          value={profileForm.last_name || profileForm.lastName || ''}
                          onChange={(e) => setProfileForm({...profileForm, last_name: e.target.value})}
                          className={darkMode ? "bg-gray-700 text-white border-gray-600" : "border-gray-300"}
                          required
                          placeholder="Enter your last name"
                        />
                      </div>
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          Email Address *
                        </label>
                        <Input
                          value={profileForm.email || ''}
                          onChange={(e) => setProfileForm({...profileForm, email: e.target.value})}
                          type="email"
                          className={darkMode ? "bg-gray-700 text-white border-gray-600" : "border-gray-300"}
                          required
                          placeholder="your.email@example.com"
                        />
                      </div>
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          Phone Number *
                        </label>
                        <Input
                          value={profileForm.phone || ''}
                          onChange={(e) => setProfileForm({...profileForm, phone: e.target.value})}
                          type="tel"
                          className={darkMode ? "bg-gray-700 text-white border-gray-600" : "border-gray-300"}
                          required
                          placeholder="+2348012345678"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Location Information Section */}
                  <div className={`p-4 rounded-xl border ${darkMode ? 'border-gray-700 bg-gray-800' : 'border-blue-100 bg-blue-50'}`}>
                    <h4 className={`text-lg font-semibold mb-4 flex items-center ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                      <MapPin className="h-5 w-5 text-blue-600 mr-2" />
                      Location Information
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          City *
                        </label>
                        <Input
                          value={profileForm.city || ''}
                          onChange={(e) => setProfileForm({...profileForm, city: e.target.value})}
                          className={darkMode ? "bg-gray-700 text-white border-gray-600" : "border-gray-300"}
                          required
                          placeholder="e.g., Lagos"
                        />
                      </div>
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          State *
                        </label>
                        <Input
                          value={profileForm.state || ''}
                          onChange={(e) => setProfileForm({...profileForm, state: e.target.value})}
                          className={darkMode ? "bg-gray-700 text-white border-gray-600" : "border-gray-300"}
                          required
                          placeholder="e.g., Lagos State"
                        />
                      </div>
                      <div>
                        <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                          Country
                        </label>
                        <Input
                          value={profileForm.country || 'Nigeria'}
                          onChange={(e) => setProfileForm({...profileForm, country: e.target.value})}
                          className={darkMode ? "bg-gray-700 text-white border-gray-600" : "border-gray-300"}
                          disabled
                        />
                      </div>
                    </div>
                    <div className="mt-4">
                      <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                        Full Address *
                      </label>
                      <Input
                        value={profileForm.address || ''}
                        onChange={(e) => setProfileForm({...profileForm, address: e.target.value})}
                        className={darkMode ? "bg-gray-700 text-white border-gray-600" : "border-gray-300"}
                        required
                        placeholder="Street address, Landmark, Area"
                      />
                    </div>
                  </div>

                  {/* Bio Section */}
                  <div className={`p-4 rounded-xl border ${darkMode ? 'border-gray-700 bg-gray-800' : 'border-blue-100 bg-blue-50'}`}>
                    <h4 className={`text-lg font-semibold mb-4 flex items-center ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                      <FileText className="h-5 w-5 text-blue-600 mr-2" />
                      About Me
                    </h4>
                    <div>
                      <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                        Bio & Description
                      </label>
                      <textarea
                        value={profileForm.bio || ''}
                        onChange={(e) => setProfileForm({...profileForm, bio: e.target.value})}
                        rows={5}
                        className={`w-full px-3 py-3 border rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all ${
                          darkMode ? 'border-gray-600 bg-gray-700 text-white' : 'border-gray-300'
                        }`}
                        placeholder="Tell us about yourself...
• Your favorite farm products
• Your shopping preferences
• Any dietary requirements
• Why you love supporting local farmers"
                      />
                      <p className={`text-xs mt-2 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                        A good bio helps farmers understand your preferences better
                      </p>
                    </div>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex flex-col sm:flex-row gap-3 pt-4 border-t border-gray-200 dark:border-gray-700">
                    <Button
                      onClick={saveProfile}
                      className="flex-1 bg-blue-600 hover:bg-blue-700 text-white py-3 text-lg font-semibold"
                    >
                      <CheckCircle2 className="h-5 w-5 mr-2" />
                      Save All Changes
                    </Button>
                    <Button
                      onClick={cancelEditing}
                      variant="outline"
                      className="flex-1 py-3 text-lg font-semibold border-2"
                    >
                      <X className="h-5 w-5 mr-2" />
                      Cancel
                    </Button>
                  </div>

                  {/* Quick Tips */}
                  <div className={`p-4 rounded-xl border ${darkMode ? 'border-blue-900 bg-blue-900/20' : 'border-blue-200 bg-blue-50'}`}>
                    <div className="flex items-start space-x-3">
                      <Info className="h-5 w-5 text-blue-600 mt-0.5" />
                      <div>
                        <h5 className={`font-semibold ${darkMode ? 'text-blue-300' : 'text-blue-800'}`}>Profile Tips</h5>
                        <ul className={`text-sm space-y-1 mt-2 ${darkMode ? 'text-blue-400' : 'text-blue-700'}`}>
                          <li>• Complete profiles get better recommendations</li>
                          <li>• Keep your contact information updated for deliveries</li>
                          <li>• Add your preferences for personalized shopping</li>
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  {/* Enhanced Profile Header */}
                  <div className="text-center">
                    <div className="relative inline-block">
                      <div className="w-20 h-20 bg-gradient-to-r from-blue-500 to-blue-600 rounded-full flex items-center justify-center mx-auto mb-4 overflow-hidden">
                        {userProfile.profile_photo ? (
                          <img
                            src={userProfile.profile_photo}
                            alt="Profile"
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <User className="h-8 w-8 text-white" />
                        )}
                      </div>
                    </div>
                    <h4 className={`text-xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                      {userProfile.first_name} {userProfile.last_name}
                    </h4>
                    <p className={darkMode ? 'text-gray-400' : 'text-gray-600'}>{userProfile.email}</p>
                    <div className="flex justify-center space-x-2 mt-2">
                      <Badge className={darkMode ? 'bg-blue-900 text-blue-300' : 'bg-blue-100 text-blue-800'}>
                        {userProfile.user_type === 'business' ? 'Business Buyer' : 'Individual Buyer'}
                      </Badge>
                    </div>
                  </div>

                  {/* User Info */}
                  <div className="space-y-4">
                    {userProfile.phone && (
                      <div className={`flex items-center justify-between p-3 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-gray-50'}`}>
                        <div className="flex items-center space-x-3">
                          <Phone className="h-4 w-4 text-gray-600" />
                          <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Phone</span>
                        </div>
                        <span className={`text-sm font-medium ${darkMode ? 'text-white' : 'text-gray-900'}`}>{userProfile.phone}</span>
                      </div>
                    )}

                    {userProfile.address && (
                      <div className={`flex items-center justify-between p-3 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-gray-50'}`}>
                        <div className="flex items-center space-x-3">
                          <MapPin className="h-4 w-4 text-gray-600" />
                          <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Address</span>
                        </div>
                        <span className={`text-sm font-medium ${darkMode ? 'text-white' : 'text-gray-900'}`}>{userProfile.address}</span>
                      </div>
                    )}

                    {userProfile.city && userProfile.state && (
                      <div className={`flex items-center justify-between p-3 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-gray-50'}`}>
                        <div className="flex items-center space-x-3">
                          <MapPin className="h-4 w-4 text-gray-600" />
                          <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Location</span>
                        </div>
                        <span className={`text-sm font-medium ${darkMode ? 'text-white' : 'text-gray-900'}`}>{userProfile.city}, {userProfile.state}</span>
                      </div>
                    )}

                    <div className={`flex items-center justify-between p-3 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-gray-50'}`}>
                      <div className="flex items-center space-x-3">
                        <Calendar className="h-4 w-4 text-gray-600" />
                        <span className={`text-sm ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Member Since</span>
                      </div>
                      <span className={`text-sm font-medium ${darkMode ? 'text-white' : 'text-gray-900'}`}>{formatDate(userProfile.joinDate)}</span>
                    </div>

                    {userProfile.bio && (
                      <div className={`p-3 rounded-lg ${darkMode ? 'bg-gray-700' : 'bg-gray-50'}`}>
                        <p className={`text-sm mb-2 ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>About Me</p>
                        <p className={`text-sm ${darkMode ? 'text-white' : 'text-gray-900'}`}>{userProfile.bio}</p>
                      </div>
                    )}
                  </div>

                  {/* Profile Completion */}
                  <ProfileCompletionBar completion={userProfile.completedProfile || 0} />

                  {/* Action Buttons */}
                  <div className="flex space-x-3">
                    <Button onClick={startEditingProfile} className="flex-1 bg-blue-600 hover:bg-blue-700 text-white">
                      <Edit3 className="h-4 w-4 mr-2" />
                      Edit Profile
                    </Button>
                  </div>

                  {/* Stats Summary */}
                  <div className="grid grid-cols-3 gap-4 pt-4 border-t border-gray-200 dark:border-gray-700">
                    <div className="text-center">
                      <p className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{orders.length}</p>
                      <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Orders</p>
                    </div>
                    <div className="text-center">
                      <p className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{favorites.length}</p>
                      <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Favorites</p>
                    </div>
                    <div className="text-center">
                      <p className={`text-2xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>{analytics?.favorite_farmers || 0}</p>
                      <p className={`text-xs ${darkMode ? 'text-gray-400' : 'text-gray-600'}`}>Farmers</p>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Wallet Modal */}
      {showWalletModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className={`max-w-md w-full rounded-xl ${darkMode ? 'bg-gray-800' : 'bg-white'} p-6`}>
            <div className="flex items-center justify-between mb-6">
              <h3 className={`text-xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'}`}>
                <Wallet className="h-5 w-5 inline mr-2 text-green-500" />
                Wallet Management
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowWalletModal(false)}
                className={darkMode ? "text-gray-400 hover:text-white" : "text-gray-600 hover:text-gray-900"}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>

            {/* Current Balance */}
            <div className={`p-4 rounded-lg mb-6 text-center ${
              darkMode ? 'bg-blue-900/20 border border-blue-800' : 'bg-blue-50 border border-blue-200'
            }`}>
              <p className={darkMode ? 'text-gray-400' : 'text-gray-600'}>Current Balance</p>
              <p className={`text-3xl font-bold ${darkMode ? 'text-white' : 'text-gray-900'} mt-2`}>
                {formatCurrency(walletBalance)}
              </p>
            </div>

            {/* Deposit Section */}
            <div className="space-y-4">
              <h4 className={`font-semibold ${darkMode ? 'text-white' : 'text-gray-900'}`}>Add Funds to Wallet</h4>

              <div>
                <label className={`block text-sm font-medium mb-2 ${darkMode ? 'text-gray-300' : 'text-gray-700'}`}>
                  Amount to Deposit (₦)
                </label>
                <Input
                  type="number"
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  placeholder="Enter amount"
                  className={darkMode ? 'bg-gray-700 border-gray-600 text-white' : ''}
                  min="100"
                  step="100"
                />
                <p className={`text-xs mt-1 ${darkMode ? 'text-gray-400' : 'text-gray-500'}`}>
                  Minimum deposit: ₦100
                </p>
              </div>

              {/* Quick Amount Buttons */}
              <div className="grid grid-cols-3 gap-2">
                {[1000, 5000, 10000, 20000, 50000, 100000].map((amount) => (
                  <Button
                    key={amount}
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setDepositAmount(amount.toString())}
                    className={darkMode ? "border-blue-800 text-blue-400 hover:bg-blue-900/20" : "border-blue-200 text-blue-600 hover:bg-blue-50"}
                  >
                    ₦{(amount / 1000)}K
                  </Button>
                ))}
              </div>

              <Button
                onClick={handleWalletTopup}
                disabled={!depositAmount || depositAmount < 100 || walletLoading}
                className="w-full bg-green-600 hover:bg-green-700 dark:bg-green-700 dark:hover:bg-green-600 text-white"
              >
                {walletLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                    Processing...
                  </>
                ) : (
                  <>
                    <CreditCard className="h-4 w-4 mr-2" />
                    Pay {depositAmount ? formatCurrency(parseFloat(depositAmount)) : ''}
                  </>
                )}
              </Button>
            </div>

            {/* Order Summary if cart has items */}
            {cartItems.length > 0 && (
              <div className={`mt-6 p-4 rounded-lg border ${
                darkMode ? 'bg-gray-700 border-gray-600' : 'bg-gray-50 border-gray-200'
              }`}>
                <h4 className={`font-semibold mb-3 ${darkMode ? 'text-white' : 'text-gray-900'}`}>Order Summary</h4>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className={darkMode ? 'text-gray-400' : 'text-gray-600'}>Cart Subtotal</span>
                    <span>{formatCurrency(getTotalCartValue())}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className={darkMode ? 'text-gray-400' : 'text-gray-600'}>Delivery Fee</span>
                    <span>{formatCurrency(1500)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className={darkMode ? 'text-gray-400' : 'text-gray-600'}>Service Fee</span>
                    <span>{formatCurrency(500)}</span>
                  </div>
                  <div className="border-t border-gray-300 dark:border-gray-600 pt-2">
                    <div className="flex justify-between font-semibold">
                      <span className={darkMode ? 'text-white' : 'text-gray-900'}>Total Required</span>
                      <span className={darkMode ? 'text-white' : 'text-gray-900'}>
                        {formatCurrency(getTotalCartValue() + 2000)}
                      </span>
                    </div>
                  </div>
                  {walletBalance < (getTotalCartValue() + 2000) && (
                    <div className="flex justify-between text-red-500 text-xs">
                      <span>Shortage</span>
                      <span>{formatCurrency((getTotalCartValue() + 2000) - walletBalance)}</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Info Message */}
            <div className={`mt-4 p-3 rounded-lg text-sm ${
              darkMode ? 'bg-blue-900/20 text-blue-300' : 'bg-blue-50 text-blue-700'
            }`}>
              <Info className="h-4 w-4 inline mr-2" />
              💳 Use test card: 408 408 408 408 408 408 (Test mode - no real money)
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BuyerDashboard;