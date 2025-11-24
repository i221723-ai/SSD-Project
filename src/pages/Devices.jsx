import React, { useState, useEffect } from 'react';
import { Footer, Navbar } from "../components";
import { api } from "../utils/api";
import toast from "react-hot-toast";

const Devices = () => {
  const [devices, setDevices] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDevices();
  }, []);

  const loadDevices = async () => {
    try {
      const data = await api.getDevices();
      setDevices(data);
    } catch (error) {
      toast.error("Failed to load devices");
      console.error("Devices error:", error);
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (dateString) => {
    if (!dateString) return 'Never';
    const date = new Date(dateString);
    return date.toLocaleString();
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
        <h1 className="text-center">Your Devices</h1>
        <hr />
        <div className="row">
          <div className="col-md-8 mx-auto">
            {(!Array.isArray(devices) || devices.length === 0) ? (
              <div className="alert alert-info text-center">
                No devices found
              </div>
            ) : (
              <div className="list-group">
                {(Array.isArray(devices) ? devices : []).map((device) => (
                  <div key={device.id} className="list-group-item">
                    <div className="d-flex justify-content-between align-items-center">
                      <div>
                        <h5 className="mb-1">{device.device_name || 'Unknown Device'}</h5>
                        <p className="mb-1">
                          <small className="text-muted">
                            {device.browser} on {device.os}
                          </small>
                        </p>
                        <p className="mb-0">
                          <small className="text-muted">
                            Last used: {formatDate(device.last_used_at)}
                          </small>
                        </p>
                        {device.is_trusted && (
                          <span className="badge bg-success mt-2">Trusted Device</span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      <Footer />
    </>
  );
};

export default Devices;

