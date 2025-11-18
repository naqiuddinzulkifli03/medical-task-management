import React, { useState, useEffect, useCallback } from 'react';
import {
  getAllEquipment,
  createEquipment,
  updateEquipment,
  deleteEquipment,
  searchEquipment,
  getDepartments,
  getManufacturers,
  Equipment,
  EquipmentFilters,
  CreateEquipmentData,
  UpdateEquipmentData
} from '../../services/equipmentService';
import EquipmentCard from './EquipmentCard';
import EquipmentForm from './EquipmentForm';
import EquipmentFiltersPanel from './EquipmentFiltersPanel';
import EquipmentDetails from './EquipmentDetails';
import './EquipmentManagement.css';

const EquipmentManagement: React.FC = () => {
  const [equipment, setEquipment] = useState<Equipment[]>([]);
  const [filteredEquipment, setFilteredEquipment] = useState<Equipment[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState<boolean>(false);
  const [editingEquipment, setEditingEquipment] = useState<Equipment | null>(null);
  const [showDetails, setShowDetails] = useState<boolean>(false);
  const [selectedEquipmentId, setSelectedEquipmentId] = useState<string | null>(null);
  const [showFilters, setShowFilters] = useState<boolean>(false);
  const [departments, setDepartments] = useState<string[]>([]);
  const [manufacturers, setManufacturers] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [filters, setFilters] = useState<EquipmentFilters>({
    page: 1,
    limit: 20,
    sortBy: 'name',
    sortOrder: 'asc'
  });
  const [pagination, setPagination] = useState({
    currentPage: 1,
    totalPages: 1,
    totalItems: 0,
    itemsPerPage: 20
  });

  // Fetch equipment data
  const fetchEquipment = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      
      const response = await getAllEquipment(filters);
      setEquipment(response.data || []);
      setPagination({
        currentPage: response.currentPage || 1,
        totalPages: response.totalPages || 1,
        totalItems: response.totalItems || 0,
        itemsPerPage: response.itemsPerPage || 20
      });
    } catch (err) {
      console.error('Error fetching equipment:', err);
      setError('Failed to load equipment. Please try again.');
      // Use mock data as fallback
      setEquipment(getMockEquipment());
    } finally {
      setLoading(false);
    }
  }, [filters]);

  // Fetch departments and manufacturers
  const fetchMetadata = useCallback(async () => {
    try {
      const [deptResponse, mfgResponse] = await Promise.all([
        getDepartments(),
        getManufacturers()
      ]);
      const depts = (deptResponse.data || []).filter((d: string) => d === 'Endoscopy');
      setDepartments(depts.length ? depts : ['Endoscopy']);
      const mfgs = (mfgResponse.data || []);
      const endoscopyMfgs = ['Olympus', 'Pentax', 'Fujifilm'];
      const filteredMfgs = Array.isArray(mfgs) && mfgs.length ? mfgs.filter((m: string) => endoscopyMfgs.includes(m)) : endoscopyMfgs;
      setManufacturers(filteredMfgs.length ? filteredMfgs : endoscopyMfgs);
    } catch (err) {
      console.error('Error fetching metadata:', err);
      // Use mock data as fallback
      setDepartments(['Endoscopy']);
      setManufacturers(['Olympus', 'Pentax', 'Fujifilm']);
    }
  }, []);

  useEffect(() => {
    fetchEquipment();
    fetchMetadata();
  }, [fetchEquipment, fetchMetadata]);

  // Filter equipment based on search term (restricted to Endoscopy)
  useEffect(() => {
    const endoscopyOnly = equipment.filter(item =>
      (item.department && item.department.toLowerCase() === 'endoscopy') ||
      (item.name && item.name.toLowerCase().includes('endosc'))
    );

    if (!searchTerm.trim()) {
      setFilteredEquipment(endoscopyOnly);
    } else {
      const filtered = endoscopyOnly.filter(item =>
        item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.serialNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.model.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.manufacturer.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.department.toLowerCase().includes(searchTerm.toLowerCase())
      );
      setFilteredEquipment(filtered);
    }
  }, [equipment, searchTerm]);

  // Handle equipment creation
  const handleCreateEquipment = async (data: CreateEquipmentData) => {
    try {
      setLoading(true);
      await createEquipment(data);
      setShowForm(false);
      fetchEquipment();
      alert('Equipment created successfully!');
    } catch (err) {
      console.error('Error creating equipment:', err);
      setError('Failed to create equipment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Handle equipment update
  const handleUpdateEquipment = async (id: string, data: UpdateEquipmentData) => {
    try {
      setLoading(true);
      await updateEquipment(id, data);
      setEditingEquipment(null);
      setShowForm(false);
      fetchEquipment();
      alert('Equipment updated successfully!');
    } catch (err) {
      console.error('Error updating equipment:', err);
      setError('Failed to update equipment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Handle equipment deletion
  const handleDeleteEquipment = async (id: string) => {
    if (!window.confirm('Are you sure you want to delete this equipment?')) {
      return;
    }

    try {
      setLoading(true);
      await deleteEquipment(id);
      fetchEquipment();
      alert('Equipment deleted successfully!');
    } catch (err) {
      console.error('Error deleting equipment:', err);
      setError('Failed to delete equipment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  // Handle filter changes
  const handleFilterChange = (newFilters: EquipmentFilters) => {
    setFilters({ ...filters, ...newFilters, page: 1 });
  };

  // Handle pagination
  const handlePageChange = (page: number) => {
    setFilters({ ...filters, page });
  };

  // Handle edit click
  const handleEditClick = (equipment: Equipment) => {
    setEditingEquipment(equipment);
    setShowForm(true);
  };

  // Handle form close
  const handleFormClose = () => {
    setShowForm(false);
    setEditingEquipment(null);
  };

  // Typed submit handler for update when editing
  const handleSubmitUpdate = (data: UpdateEquipmentData) => {
    if (!editingEquipment) return;
    return handleUpdateEquipment(editingEquipment._id, data);
  };

  // Handle view details
  const handleViewDetails = (equipmentId: string) => {
    setSelectedEquipmentId(equipmentId);
    setShowDetails(true);
  };

  // Handle details close
  const handleDetailsClose = () => {
    setShowDetails(false);
    setSelectedEquipmentId(null);
  };

  // Handle edit from details
  const handleEditFromDetails = (equipment: Equipment) => {
    setEditingEquipment(equipment);
    setShowDetails(false);
    setShowForm(true);
  };

  // Get status color
  const getStatusColor = (status: Equipment['status']) => {
    switch (status) {
      case 'operational': return '#10b981';
      case 'under_maintenance': return '#f59e0b';
      case 'needs_repair': return '#ef4444';
      case 'out_of_service': return '#6b7280';
      default: return '#6b7280';
    }
  };

  // Mock data for fallback
  const getMockEquipment = (): Equipment[] => [
    {
      _id: 'endo-1',
      name: 'Olympus CV-190 Video Processor',
      serialNumber: 'ENDO-001',
      model: 'CV-190',
      manufacturer: 'Olympus',
      department: 'Endoscopy',
      purchaseDate: '2020-01-15',
      nextMaintenanceDate: '2024-02-15',
      status: 'operational',
      location: 'Endoscopy Suite A',
      createdAt: '2020-01-15T00:00:00Z',
      updatedAt: '2024-01-15T00:00:00Z'
    },
    {
      _id: 'endo-2',
      name: 'Fujifilm ELUXEO 7000 System',
      serialNumber: 'ENDO-002',
      model: '7000 System',
      manufacturer: 'Fujifilm',
      department: 'Endoscopy',
      purchaseDate: '2021-03-10',
      nextMaintenanceDate: '2024-03-10',
      status: 'under_maintenance',
      location: 'Endoscopy Suite B',
      createdAt: '2021-03-10T00:00:00Z',
      updatedAt: '2024-01-10T00:00:00Z'
    }
  ];

  return (
    <div className="equipment-management">
      {/* Header */}
      <div className="equipment-header">
        <div className="header-left">
          <h1>Equipment Management</h1>
          <p>Manage and monitor medical equipment inventory</p>
        </div>
        <div className="header-actions">
          <button
            className="btn btn-secondary"
            onClick={() => setShowFilters(!showFilters)}
          >
            <i className="fas fa-filter"></i>
            Filters
          </button>
          <button
            className="btn btn-primary"
            onClick={() => setShowForm(true)}
          >
            <i className="fas fa-plus"></i>
            Add Equipment
          </button>
        </div>
      </div>

      {/* Error Banner */}
      {error && (
        <div className="error-banner">
          <i className="fas fa-exclamation-triangle"></i>
          {error}
          <button onClick={() => setError(null)}>
            <i className="fas fa-times"></i>
          </button>
        </div>
      )}

      {/* Controls */}
      <div className="equipment-controls">
        <div className="search-bar">
          <i className="fas fa-search"></i>
          <input
            type="text"
            placeholder="Search equipment..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="view-controls">
          <button
            className={`view-btn ${viewMode === 'grid' ? 'active' : ''}`}
            onClick={() => setViewMode('grid')}
          >
            <i className="fas fa-th"></i>
          </button>
          <button
            className={`view-btn ${viewMode === 'list' ? 'active' : ''}`}
            onClick={() => setViewMode('list')}
          >
            <i className="fas fa-list"></i>
          </button>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <EquipmentFiltersPanel
          filters={filters}
          departments={departments}
          manufacturers={manufacturers}
          onFilterChange={handleFilterChange}
          onClose={() => setShowFilters(false)}
        />
      )}

      {/* Equipment Grid/List */}
      {loading ? (
        <div className="loading-container">
          <div className="spinner"></div>
          <p>Loading equipment...</p>
        </div>
      ) : (
        <>
          <div className={`equipment-container ${viewMode}`}>
            {filteredEquipment.length === 0 ? (
              <div className="empty-state">
                <i className="fas fa-box-open"></i>
                <h3>No Equipment Found</h3>
                <p>No equipment matches your current filters.</p>
                <button
                  className="btn btn-primary"
                  onClick={() => setShowForm(true)}
                >
                  Add First Equipment
                </button>
              </div>
            ) : (
              filteredEquipment.map((item) => (
                <EquipmentCard
                  key={item._id}
                  equipment={item}
                  viewMode={viewMode}
                  onEdit={handleEditClick}
                  onDelete={handleDeleteEquipment}
                  onViewDetails={handleViewDetails}
                  getStatusColor={getStatusColor}
                />
              ))
            )}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="pagination">
              <button
                className="pagination-btn"
                disabled={pagination.currentPage === 1}
                onClick={() => handlePageChange(pagination.currentPage - 1)}
              >
                <i className="fas fa-chevron-left"></i>
              </button>
              
              <div className="pagination-info">
                Page {pagination.currentPage} of {pagination.totalPages}
                ({pagination.totalItems} items)
              </div>
              
              <button
                className="pagination-btn"
                disabled={pagination.currentPage === pagination.totalPages}
                onClick={() => handlePageChange(pagination.currentPage + 1)}
              >
                <i className="fas fa-chevron-right"></i>
              </button>
            </div>
          )}
        </>
      )}

      {/* Equipment Form Modal */}
      {showForm && (
        <EquipmentForm
          equipment={editingEquipment}
          departments={departments}
          manufacturers={manufacturers}
          onSubmit={editingEquipment ? handleSubmitUpdate : handleCreateEquipment}
          onClose={handleFormClose}
          loading={loading}
        />
      )}

      {/* Equipment Details Modal */}
      {showDetails && selectedEquipmentId && (
        <EquipmentDetails
          equipmentId={selectedEquipmentId}
          onClose={handleDetailsClose}
          onEdit={handleEditFromDetails}
        />
      )}
    </div>
  );
};

export default EquipmentManagement;