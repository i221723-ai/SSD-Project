import React, { useState, useEffect } from 'react';
import { Footer, Navbar } from "../components";
import { api } from "../utils/api";
import toast from "react-hot-toast";
import { useNavigate } from 'react-router-dom';

const Profile = () => {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [profile, setProfile] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    dateOfBirth: '',
    profilePicture: '',
    bio: ''
  });
  const [settings, setSettings] = useState({
    emailNotifications: true,
    smsNotifications: false,
    marketingEmails: false,
    privacyProfileVisible: true,
    privacyShowEmail: false,
    privacyShowPhone: false
  });

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      setLoading(true);
      const data = await api.getProfile();
      setProfile({
        firstName: data.first_name || '',
        lastName: data.last_name || '',
        email: data.email || '',
        phone: data.phone || '',
        dateOfBirth: data.date_of_birth ? data.date_of_birth.split('T')[0] : '',
        profilePicture: data.profile_picture || '',
        bio: data.bio || ''
      });
      if (data.settings) {
        setSettings({
          emailNotifications: data.settings.email_notifications === 1,
          smsNotifications: data.settings.sms_notifications === 1,
          marketingEmails: data.settings.marketing_emails === 1,
          privacyProfileVisible: data.settings.privacy_profile_visible === 1,
          privacyShowEmail: data.settings.privacy_show_email === 1,
          privacyShowPhone: data.settings.privacy_show_phone === 1
        });
      }
    } catch (error) {
      console.error('Error loading profile:', error);
      toast.error(error.message || 'Failed to load profile');
      if ((error.message && (error.message.toLowerCase().includes('token') || error.message.toLowerCase().includes('unauthorized'))) || error.status === 401 || error.status === 403) {
        navigate('/login');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleProfileChange = (e) => {
    const { name, value } = e.target;
    setProfile(prev => ({ ...prev, [name]: value }));
  };

  const handleSettingsChange = (e) => {
    const { name, checked } = e.target;
    setSettings(prev => ({ ...prev, [name]: checked }));
  };

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await api.updateProfile({
        firstName: profile.firstName,
        lastName: profile.lastName,
        phone: profile.phone,
        dateOfBirth: profile.dateOfBirth,
        profilePicture: profile.profilePicture,
        bio: profile.bio
      });
      toast.success('Profile updated successfully');
    } catch (error) {
      console.error('Error updating profile:', error);
      toast.error(error.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  const handleSettingsSubmit = async (e) => {
    e.preventDefault();
    try {
      setSaving(true);
      await api.updateSettings(settings);
      toast.success('Settings updated successfully');
    } catch (error) {
      console.error('Error updating settings:', error);
      toast.error(error.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="container my-5">
          <div className="text-center">
            <div className="spinner-border" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="container my-5">
        <h1 className="text-center mb-4">My Profile</h1>
        
        <div className="row">
          {/* Profile Information */}
          <div className="col-md-6 mb-4">
            <div className="card">
              <div className="card-header">
                <h5>Profile Information</h5>
              </div>
              <div className="card-body">
                <form onSubmit={handleProfileSubmit}>
                  <div className="mb-3">
                    <label htmlFor="firstName" className="form-label">First Name</label>
                    <input
                      type="text"
                      className="form-control"
                      id="firstName"
                      name="firstName"
                      value={profile.firstName}
                      onChange={handleProfileChange}
                    />
                  </div>
                  
                  <div className="mb-3">
                    <label htmlFor="lastName" className="form-label">Last Name</label>
                    <input
                      type="text"
                      className="form-control"
                      id="lastName"
                      name="lastName"
                      value={profile.lastName}
                      onChange={handleProfileChange}
                    />
                  </div>
                  
                  <div className="mb-3">
                    <label htmlFor="email" className="form-label">Email</label>
                    <input
                      type="email"
                      className="form-control"
                      id="email"
                      value={profile.email}
                      disabled
                    />
                    <small className="form-text text-muted">Email cannot be changed</small>
                  </div>
                  
                  <div className="mb-3">
                    <label htmlFor="phone" className="form-label">Phone Number</label>
                    <input
                      type="tel"
                      className="form-control"
                      id="phone"
                      name="phone"
                      value={profile.phone}
                      onChange={handleProfileChange}
                      placeholder="+1234567890"
                    />
                  </div>
                  
                  <div className="mb-3">
                    <label htmlFor="dateOfBirth" className="form-label">Date of Birth</label>
                    <input
                      type="date"
                      className="form-control"
                      id="dateOfBirth"
                      name="dateOfBirth"
                      value={profile.dateOfBirth}
                      onChange={handleProfileChange}
                    />
                  </div>
                  
                  <div className="mb-3">
                    <label htmlFor="profilePicture" className="form-label">Profile Picture URL</label>
                    <input
                      type="url"
                      className="form-control"
                      id="profilePicture"
                      name="profilePicture"
                      value={profile.profilePicture}
                      onChange={handleProfileChange}
                      placeholder="https://example.com/image.jpg"
                    />
                  </div>
                  
                  <div className="mb-3">
                    <label htmlFor="bio" className="form-label">Bio</label>
                    <textarea
                      className="form-control"
                      id="bio"
                      name="bio"
                      rows="4"
                      value={profile.bio}
                      onChange={handleProfileChange}
                      placeholder="Tell us about yourself..."
                    />
                  </div>
                  
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Profile'}
                  </button>
                </form>
              </div>
            </div>
          </div>

          {/* Settings */}
          <div className="col-md-6 mb-4">
            <div className="card">
              <div className="card-header">
                <h5>Settings</h5>
              </div>
              <div className="card-body">
                <form onSubmit={handleSettingsSubmit}>
                  <h6 className="mb-3">Notifications</h6>
                  <div className="mb-3 form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      id="emailNotifications"
                      name="emailNotifications"
                      checked={settings.emailNotifications}
                      onChange={handleSettingsChange}
                    />
                    <label className="form-check-label" htmlFor="emailNotifications">
                      Email Notifications
                    </label>
                  </div>
                  
                  <div className="mb-3 form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      id="smsNotifications"
                      name="smsNotifications"
                      checked={settings.smsNotifications}
                      onChange={handleSettingsChange}
                    />
                    <label className="form-check-label" htmlFor="smsNotifications">
                      SMS Notifications
                    </label>
                  </div>
                  
                  <div className="mb-3 form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      id="marketingEmails"
                      name="marketingEmails"
                      checked={settings.marketingEmails}
                      onChange={handleSettingsChange}
                    />
                    <label className="form-check-label" htmlFor="marketingEmails">
                      Marketing Emails
                    </label>
                  </div>
                  
                  <hr />
                  
                  <h6 className="mb-3">Privacy</h6>
                  <div className="mb-3 form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      id="privacyProfileVisible"
                      name="privacyProfileVisible"
                      checked={settings.privacyProfileVisible}
                      onChange={handleSettingsChange}
                    />
                    <label className="form-check-label" htmlFor="privacyProfileVisible">
                      Profile Visible to Others
                    </label>
                  </div>
                  
                  <div className="mb-3 form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      id="privacyShowEmail"
                      name="privacyShowEmail"
                      checked={settings.privacyShowEmail}
                      onChange={handleSettingsChange}
                    />
                    <label className="form-check-label" htmlFor="privacyShowEmail">
                      Show Email Address
                    </label>
                  </div>
                  
                  <div className="mb-3 form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      id="privacyShowPhone"
                      name="privacyShowPhone"
                      checked={settings.privacyShowPhone}
                      onChange={handleSettingsChange}
                    />
                    <label className="form-check-label" htmlFor="privacyShowPhone">
                      Show Phone Number
                    </label>
                  </div>
                  
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'Saving...' : 'Save Settings'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>

        {/* Security Section */}
        <div className="row mt-4">
          <div className="col-md-12">
            <div className="card">
              <div className="card-header">
                <h5>Security</h5>
              </div>
              <div className="card-body">
                <div className="d-flex justify-content-between align-items-center">
                  <div>
                    <h6>Change Password</h6>
                    <p className="text-muted mb-0">Update your password to keep your account secure</p>
                  </div>
                  <button
                    className="btn btn-outline-primary"
                    onClick={() => navigate('/change-password')}
                  >
                    Change Password
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default Profile;

