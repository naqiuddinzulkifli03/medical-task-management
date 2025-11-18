import React, { useState } from 'react';
import './QuotationForm.css';

interface QuotationItem {
  description: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
}

interface QuotationFormData {
  quotationNumber: string;
  requestId: string;
  date: string;
  customerName: string;
  items: QuotationItem[];
  subtotal: number;
  tax: number;
  total: number;
  terms: string;
  validityPeriod: string;
}

const QuotationForm: React.FC = () => {
  const [formData, setFormData] = useState<QuotationFormData>({
    quotationNumber: `QT-${new Date().getFullYear()}-${Math.floor(Math.random() * 1000)}`,
    requestId: 'REQ-123', // This would come from the repair request
    date: new Date().toISOString().split('T')[0],
    customerName: '',
    items: [],
    subtotal: 0,
    tax: 0,
    total: 0,
    terms: 'Payment is due within 30 days',
    validityPeriod: '30 days'
  });

  const [newItem, setNewItem] = useState<QuotationItem>({
    description: '',
    quantity: 1,
    unitPrice: 0,
    totalPrice: 0
  });

  const calculateItemTotal = (item: QuotationItem): number => {
    return item.quantity * item.unitPrice;
  };

  const handleNewItemChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    const updatedItem = { ...newItem, [name]: value };
    updatedItem.totalPrice = calculateItemTotal(updatedItem);
    setNewItem(updatedItem);
  };

  const handleAddItem = () => {
    if (newItem.description && newItem.quantity > 0 && newItem.unitPrice > 0) {
      const updatedItems = [...formData.items, { ...newItem }];
      const subtotal = updatedItems.reduce((sum, item) => sum + item.totalPrice, 0);
      const tax = subtotal * 0.1; // 10% tax
      
      setFormData(prev => ({
        ...prev,
        items: updatedItems,
        subtotal,
        tax,
        total: subtotal + tax
      }));

      setNewItem({
        description: '',
        quantity: 1,
        unitPrice: 0,
        totalPrice: 0
      });
    }
  };

  const handleRemoveItem = (index: number) => {
    const updatedItems = formData.items.filter((_, i) => i !== index);
    const subtotal = updatedItems.reduce((sum, item) => sum + item.totalPrice, 0);
    const tax = subtotal * 0.1;

    setFormData(prev => ({
      ...prev,
      items: updatedItems,
      subtotal,
      tax,
      total: subtotal + tax
    }));
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    // Here you would submit the quotation to your backend
    console.log('Submitting quotation:', formData);
  };

  return (
    <div className="quotation-container">
      <h2>Create Quotation</h2>
      <form onSubmit={handleSubmit} className="quotation-form">
        <div className="form-header">
          <div className="form-group">
            <label>Quotation Number</label>
            <input
              type="text"
              value={formData.quotationNumber}
              readOnly
              className="readonly-field"
            />
          </div>
          <div className="form-group">
            <label>Date</label>
            <input
              type="date"
              name="date"
              value={formData.date}
              onChange={handleInputChange}
              required
            />
          </div>
        </div>

        <div className="form-row">
          <div className="form-group">
            <label>Request ID</label>
            <input
              type="text"
              value={formData.requestId}
              readOnly
              className="readonly-field"
            />
          </div>
          <div className="form-group">
            <label>Customer Name</label>
            <input
              type="text"
              name="customerName"
              value={formData.customerName}
              onChange={handleInputChange}
              required
            />
          </div>
        </div>

        <div className="items-section">
          <h3>Items</h3>
          <div className="new-item-form">
            <input
              type="text"
              name="description"
              value={newItem.description}
              onChange={handleNewItemChange}
              placeholder="Item description"
              className="item-description"
            />
            <input
              type="number"
              name="quantity"
              value={newItem.quantity}
              onChange={handleNewItemChange}
              min="1"
              className="item-quantity"
            />
            <input
              type="number"
              name="unitPrice"
              value={newItem.unitPrice}
              onChange={handleNewItemChange}
              min="0"
              step="0.01"
              className="item-price"
            />
            <div className="item-total">${newItem.totalPrice.toFixed(2)}</div>
            <button type="button" onClick={handleAddItem} className="add-item-btn">
              Add
            </button>
          </div>

          <div className="items-table">
            <div className="table-header">
              <div className="col-description">Description</div>
              <div className="col-quantity">Qty</div>
              <div className="col-price">Unit Price</div>
              <div className="col-total">Total</div>
              <div className="col-action">Action</div>
            </div>
            {formData.items.map((item, index) => (
              <div key={index} className="table-row">
                <div className="col-description">{item.description}</div>
                <div className="col-quantity">{item.quantity}</div>
                <div className="col-price">${item.unitPrice.toFixed(2)}</div>
                <div className="col-total">${item.totalPrice.toFixed(2)}</div>
                <div className="col-action">
                  <button
                    type="button"
                    onClick={() => handleRemoveItem(index)}
                    className="remove-item-btn"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="totals-section">
          <div className="total-row">
            <span>Subtotal:</span>
            <span>${formData.subtotal.toFixed(2)}</span>
          </div>
          <div className="total-row">
            <span>Tax (10%):</span>
            <span>${formData.tax.toFixed(2)}</span>
          </div>
          <div className="total-row total-final">
            <span>Total:</span>
            <span>${formData.total.toFixed(2)}</span>
          </div>
        </div>

        <div className="form-group">
          <label>Terms and Conditions</label>
          <textarea
            name="terms"
            value={formData.terms}
            onChange={handleInputChange}
            rows={3}
          />
        </div>

        <div className="form-group">
          <label>Validity Period</label>
          <input
            type="text"
            name="validityPeriod"
            value={formData.validityPeriod}
            onChange={handleInputChange}
            required
          />
        </div>

        <div className="form-actions">
          <button type="submit" className="submit-btn">Generate Quotation</button>
          <button type="button" className="cancel-btn">Cancel</button>
        </div>
      </form>
    </div>
  );
};

export default QuotationForm; 