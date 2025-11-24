import React, { useState, useEffect } from 'react';
import { Footer, Navbar } from "../components";
import { api } from "../utils/api";
import toast from "react-hot-toast";

const LoginHistory = () => {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const data = await api.getLoginHistory(50);
      setHistory(data);
    } catch (error) {
      toast.error("Failed to load login history");
      console.error("Login history error:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Unknown';
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  const getStatusBadge = (status) => {
    if (status === 'success') {
      return <span className="badge bg-success">Success</span>;
    }
    return <span className="badge bg-danger">Failed</span>;
  };

  if (loading) {
    return (
      <>
        <Navbar />
        <div className="container my-3 py-3">
          <div className="text-center">Loading...</div>
        </div>
        <Footer />
      </>
    );
  }

  return (
    <>
      <Navbar />
      <div className="container my-3 py-3">
        <h1 className="text-center">Login History</h1>
        <hr />
        <div className="row">
          <div className="col-md-10 mx-auto">
            {history.length === 0 ? (
              <div className="alert alert-info text-center">
                No login history found
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table table-striped">
                  <thead>
                    <tr>
                      <th>Date & Time</th>
                      <th>Status</th>
                      <th>Browser</th>
                      <th>OS</th>
                      <th>IP Address</th>
                      <th>Failure Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((entry) => (
                      <tr key={entry.id}>
                        <td>{formatDate(entry.created_at)}</td>
                        <td>{getStatusBadge(entry.login_status)}</td>
                        <td>{entry.browser || 'Unknown'}</td>
                        <td>{entry.os || 'Unknown'}</td>
                        <td>{entry.ip_address || 'Unknown'}</td>
                        <td>{entry.failure_reason || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default LoginHistory;

