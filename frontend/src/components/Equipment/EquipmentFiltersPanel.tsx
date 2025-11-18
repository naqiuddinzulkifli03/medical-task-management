import React, { useState, useEffect } from 'react';
import { EquipmentFilters } from '../../services/equipmentService';

interface EquipmentFiltersPanelProps {
  filters: EquipmentFilters;
  departments: string[];
  manufacturers: string[];
  onFilterChange: (filters: EquipmentFilters) => void;
  onClose: () => void;
}

const EquipmentFiltersPanel: React.FC<EquipmentFiltersPanelProps> = ({
  filters,
  departments,
  manufacturers,
  onFilterChange,
  onClose
}) => {
  const [localFilters, setLocalFilters] = useState<EquipmentFilters>(filters);

  useEffect(() => {
    setLocalFilters(filters);
  }, [filters]);

  const handleFilterChange = (key: keyof EquipmentFilters, value: string | number) => {
    const newFilters = {
      ...localFilters,
      [key]: value === '' ? undefined : value
    };
    setLocalFilters(newFilters);
  };

  const applyFilters = () => {
    onFilterChange(localFilters);
    onClose();
  };

  const clearFilters = () => {
    const clearedFilters: EquipmentFilters = {
      page: 1,
      limit: localFilters.limit || 20,
      sortBy: 'name',
      sortOrder: 'asc'
    };
    setLocalFilters(clearedFilters);
    onFilterChange(clearedFilters);
  };

  const statusOptions = [
    { value: 'operational', label: 'Operational' },
    { value: 'under_maintenance', label: 'Under Maintenance' },
    { value: 'needs_repair', label: 'Needs Repair' },
    { value: 'out_of_service', label: 'Out of Service' }
  ];

  const sortOptions = [
    { value: 'name', label: 'Name' },
    { value: 'purchaseDate', label: 'Purchase Date' },
    { value: 'nextMaintenanceDate', label: 'Next Maintenance' },
    { value: 'department', label: 'Department' },
    { value: 'manufacturer', label: 'Manufacturer' },
    { value: 'status', label: 'Status' }
  ];

  return (
    <div className="filters-panel">
      <div className="filters-header">
        <h3>
          <i className="fas fa-filter"></i>
          Filter Equipment
        </h3>
        <button className="close-btn" onClick={onClose}>
          <i className="fas fa-times"></i>
        </button>
      </div>

      <div className="filters-content">
        <div className="filters-grid">
          {/* Department Filter */}
          <div className="filter-group">
            <label htmlFor="department-filter">Department</label>
            <select
              id="department-filter"
              value={localFilters.department || ''}
              onChange={(e) => handleFilterChange('department', e.target.value)}
            >
              <option value="">All Departments</option>
              {departments.map(department => (
                <option key={department} value={department}>
                  {department}
                </option>
              ))}
            </select>
          </div>

          {/* Status Filter */}
          <div className="filter-group">
            <label htmlFor="status-filter">Status</label>
            <select
              id="status-filter"
              value={localFilters.status || ''}
              onChange={(e) => handleFilterChange('status', e.target.value)}
            >
              <option value="">All Statuses</option>
              {statusOptions.map(status => (
                <option key={status.value} value={status.value}>
                  {status.label}
                </option>
              ))}
            </select>
          </div>

          {/* Manufacturer Filter */}
          <div className="filter-group">
            <label htmlFor="manufacturer-filter">Manufacturer</label>
            <select
              id="manufacturer-filter"
              value={localFilters.manufacturer || ''}
              onChange={(e) => handleFilterChange('manufacturer', e.target.value)}
            >
              <option value="">All Manufacturers</option>
              {manufacturers.map(manufacturer => (
                <option key={manufacturer} value={manufacturer}>
                  {manufacturer}
                </option>
              ))}
            </select>
          </div>

          {/* Search Filter */}
          <div className="filter-group">
            <label htmlFor="search-filter">Search</label>
            <input
              type="text"
              id="search-filter"
              placeholder="Search equipment..."
              value={localFilters.search || ''}
              onChange={(e) => handleFilterChange('search', e.target.value)}
            />
          </div>

          {/* Sort By */}
          <div className="filter-group">
            <label htmlFor="sort-by-filter">Sort By</label>
            <select
              id="sort-by-filter"
              value={localFilters.sortBy || 'name'}
              onChange={(e) => handleFilterChange('sortBy', e.target.value)}
            >
              {sortOptions.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>

          {/* Sort Order */}
          <div className="filter-group">
            <label htmlFor="sort-order-filter">Sort Order</label>
            <select
              id="sort-order-filter"
              value={localFilters.sortOrder || 'asc'}
              onChange={(e) => handleFilterChange('sortOrder', e.target.value as 'asc' | 'desc')}
            >
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </div>

          {/* Items Per Page */}
          <div className="filter-group">
            <label htmlFor="limit-filter">Items Per Page</label>
            <select
              id="limit-filter"
              value={localFilters.limit || 20}
              onChange={(e) => handleFilterChange('limit', parseInt(e.target.value))}
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>

        {/* Quick Filters */}
        <div className="quick-filters">
          <h4>Quick Filters</h4>
          <div className="quick-filter-buttons">
            <button
              className={`quick-filter-btn ${localFilters.status === 'needs_repair' ? 'active' : ''}`}
              onClick={() => handleFilterChange('status', localFilters.status === 'needs_repair' ? '' : 'needs_repair')}
            >
              <i className="fas fa-exclamation-triangle"></i>
              Needs Repair
            </button>
            
            <button
              className={`quick-filter-btn ${localFilters.status === 'under_maintenance' ? 'active' : ''}`}
              onClick={() => handleFilterChange('status', localFilters.status === 'under_maintenance' ? '' : 'under_maintenance')}
            >
              <i className="fas fa-tools"></i>
              Under Maintenance
            </button>
            
            <button
              className="quick-filter-btn"
              onClick={() => {
                const today = new Date();
                const thirtyDaysFromNow = new Date(today.getTime() + (30 * 24 * 60 * 60 * 1000));
                // This would need backend support for date range filtering
                alert('Maintenance due filter would require backend implementation');
              }}
            >
              <i className="fas fa-calendar-exclamation"></i>
              Maintenance Due Soon
            </button>
          </div>
        </div>

        {/* Filter Summary */}
        <div className="filter-summary">
          <h4>Active Filters</h4>
          <div className="active-filters">
            {localFilters.department && (
              <span className="filter-tag">
                Department: {localFilters.department}
                <button onClick={() => handleFilterChange('department', '')}>
                  <i className="fas fa-times"></i>
                </button>
              </span>
            )}
            
            {localFilters.status && (
              <span className="filter-tag">
                Status: {statusOptions.find(s => s.value === localFilters.status)?.label}
                <button onClick={() => handleFilterChange('status', '')}>
                  <i className="fas fa-times"></i>
                </button>
              </span>
            )}
            
            {localFilters.manufacturer && (
              <span className="filter-tag">
                Manufacturer: {localFilters.manufacturer}
                <button onClick={() => handleFilterChange('manufacturer', '')}>
                  <i className="fas fa-times"></i>
                </button>
              </span>
            )}
            
            {localFilters.search && (
              <span className="filter-tag">
                Search: "{localFilters.search}"
                <button onClick={() => handleFilterChange('search', '')}>
                  <i className="fas fa-times"></i>
                </button>
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="filters-actions">
        <button
          className="btn btn-secondary"
          onClick={clearFilters}
        >
          <i className="fas fa-eraser"></i>
          Clear All
        </button>
        <button
          className="btn btn-primary"
          onClick={applyFilters}
        >
          <i className="fas fa-check"></i>
          Apply Filters
        </button>
      </div>
    </div>
  );
};

export default EquipmentFiltersPanel;