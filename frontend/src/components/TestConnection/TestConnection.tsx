import React, { useState } from 'react';
import axios from 'axios';

const TestConnection: React.FC = () => {
  const [testResult, setTestResult] = useState<string>('');
  const [loading, setLoading] = useState(false);

  const testConnection = async () => {
    setLoading(true);
    try {
      const apiBase = process.env.REACT_APP_API_URL || 'http://localhost:5001/api';
      const base = apiBase.replace(/\/?api\/?$/, '');

      // Test the health endpoint
      const healthResponse = await axios.get(`${base}/health`);
      console.log('Health check:', healthResponse.data);

      // Test MongoDB connection by creating test data
      const testResponse = await axios.post(`${apiBase}/test`);
      console.log('MongoDB test:', testResponse.data);

      setTestResult(JSON.stringify({
        health: healthResponse.data,
        mongoTest: testResponse.data
      }, null, 2));
    } catch (error) {
      setTestResult(JSON.stringify({
        error: 'Connection failed',
        details: error instanceof Error ? error.message : 'Unknown error'
      }, null, 2));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ padding: '20px' }}>
      <h2>Connection Test</h2>
      <button 
        onClick={testConnection}
        disabled={loading}
        style={{
          padding: '10px 20px',
          margin: '10px 0',
          backgroundColor: '#4CAF50',
          color: 'white',
          border: 'none',
          borderRadius: '4px',
          cursor: loading ? 'not-allowed' : 'pointer',
          opacity: loading ? 0.7 : 1
        }}
      >
        {loading ? 'Testing...' : 'Test Connection'}
      </button>
      {testResult && (
        <pre style={{
          backgroundColor: '#f5f5f5',
          padding: '15px',
          borderRadius: '4px',
          overflow: 'auto',
          maxWidth: '100%'
        }}>
          {testResult}
        </pre>
      )}
    </div>
  );
};

export default TestConnection;