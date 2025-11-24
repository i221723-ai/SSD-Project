import React, { useState, useEffect } from 'react';
import { api } from '../../utils/api';
import toast from 'react-hot-toast';

const SecurityAdmin = () => {
  const [auditLogs, setAuditLogs] = useState([]);
  const [failedLogins, setFailedLogins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('audit');
  const [pagination, setPagination] = useState({ page: 1, limit: 50, total: 0, pages: 0 });
  const [filters, setFilters] = useState({ action: '', user_id: '', start_date: '', end_date: '' });

  useEffect(() => {
    if (activeTab === 'audit') {
      loadAuditLogs();
    } else {
      loadFailedLogins();
    }
  }, [activeTab, pagination.page, filters]);

  const loadAuditLogs = async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.page,
        limit: pagination.limit,
        ...filters
      };
      const data = await api.admin.getAuditLogs(params);
      setAuditLogs(data.logs || []);
      setPagination(prev => ({ ...prev, ...data.pagination }));
      setLoading(false);
    } catch (error) {
      console.error('Error loading audit logs:', error);
      toast.error('Error loading audit logs');
      setLoading(false);
    }
  };

  const loadFailedLogins = async () => {
    try {
      setLoading(true);
      const params = {
        page: pagination.page,
        limit: pagination.limit
      };
      const data = await api.admin.getFailedLogins(params);
      setFailedLogins(data.failed_logins || []);
      setLoading(false);
    } catch (error) {
      console.error('Error loading failed logins:', error);
      toast.error('Error loading failed logins');
      setLoading(false);
    }
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const getStatusBadge = (status) => {
    const classes = {
      success: 'bg-success',
      failed: 'bg-danger',
      error: 'bg-danger',
      warning: 'bg-warning'
    };
    return classes[status] || 'bg-secondary';
  };

  return (
    <div className="p-4">
      <h2 className="mb-4">Security Administration</h2>

      {/* Tabs */}
      <ul className="nav nav-tabs mb-4">
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={() => setActiveTab('audit')}
          >
            Audit Logs
          </button>
        </li>
        <li className="nav-item">
          <button
            className={`nav-link ${activeTab === 'failed' ? 'active' : ''}`}
            onClick={() => setActiveTab('failed')}
          >
            Failed Login Attempts
          </button>
        </li>
      </ul>

      {/* Audit Logs Tab */}
      {activeTab === 'audit' && (
        <>
          {/* Filters */}
          <div className="card mb-4">
            <div className="card-body">
              <div className="row">
                <div className="col-md-3">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Action"
                    value={filters.action}
                    onChange={(e) => handleFilterChange('action', e.target.value)}
                  />
                </div>
                <div className="col-md-3">
                  <input
                    type="number"
                    className="form-control"
                    placeholder="User ID"
                    value={filters.user_id}
                    onChange={(e) => handleFilterChange('user_id', e.target.value)}
                  />
                </div>
                <div className="col-md-3">
                  <input
                    type="date"
                    className="form-control"
                    value={filters.start_date}
                    onChange={(e) => handleFilterChange('start_date', e.target.value)}
                  />
                </div>
                <div className="col-md-3">
                  <input
                    type="date"
                    className="form-control"
                    value={filters.end_date}
                    onChange={(e) => handleFilterChange('end_date', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Audit Logs Table */}
          {loading ? (
            <div className="text-center p-5">
              <div className="spinner-border" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
            </div>
          ) : (
            <>
              <div className="table-responsive">
                <table className="table table-striped table-sm">
                  <thead>
                    <tr>
                      <th>ID</th>
                      <th>Timestamp</th>
                      <th>User ID</th>
                      <th>Action</th>
                      <th>Status</th>
                      <th>IP Address</th>
                      <th>User Agent</th>
                      <th>Error</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map(log => (
                      <tr key={log.id}>
                        <td>{log.id}</td>
                        <td>{new Date(log.created_at).toLocaleString()}</td>
                        <td>{log.user_id || 'N/A'}</td>
                        <td>{log.action}</td>
                        <td>
                          <span className={`badge ${getStatusBadge(log.status)}`}>
                            {log.status}
                          </span>
                        </td>
                        <td>{log.ip_address}</td>
                        <td style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {log.user_agent}
                        </td>
                        <td>{log.error_message || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              <div className="d-flex justify-content-between align-items-center mt-3">
                <div>
                  Showing {((pagination.page - 1) * pagination.limit) + 1} to {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} logs
                </div>
                <nav>
                  <ul className="pagination">
                    <li className={`page-item ${pagination.page === 1 ? 'disabled' : ''}`}>
                      <button className="page-link" onClick={() => setPagination(prev => ({ ...prev, page: prev.page - 1 }))}>
                        Previous
                      </button>
                    </li>
                    {[...Array(Math.min(pagination.pages, 10))].map((_, i) => (
                      <li key={i + 1} className={`page-item ${pagination.page === i + 1 ? 'active' : ''}`}>
                        <button className="page-link" onClick={() => setPagination(prev => ({ ...prev, page: i + 1 }))}>
                          {i + 1}
                        </button>
                      </li>
                    ))}
                    <li className={`page-item ${pagination.page === pagination.pages ? 'disabled' : ''}`}>
                      <button className="page-link" onClick={() => setPagination(prev => ({ ...prev, page: prev.page + 1 }))}>
                        Next
                      </button>
                    </li>
                  </ul>
                </nav>
              </div>
            </>
          )}
        </>
      )}

      {/* Failed Logins Tab */}
      {activeTab === 'failed' && (
        <>
          {loading ? (
            <div className="text-center p-5">
              <div className="spinner-border" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
            </div>
          ) : (
            <div className="table-responsive">
              <table className="table table-striped table-sm">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Timestamp</th>
                    <th>User ID</th>
                    <th>IP Address</th>
                    <th>User Agent</th>
                    <th>Error Message</th>
                  </tr>
                </thead>
                <tbody>
                  {failedLogins.map(log => (
                    <tr key={log.id}>
                      <td>{log.id}</td>
                      <td>{new Date(log.created_at).toLocaleString()}</td>
                      <td>{log.user_id || 'N/A'}</td>
                      <td>{log.ip_address}</td>
                      <td style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {log.user_agent}
                      </td>
                      <td>{log.error_message || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default SecurityAdmin;

