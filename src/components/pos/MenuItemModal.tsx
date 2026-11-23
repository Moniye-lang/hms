'use client';

import React, { useState, useEffect } from 'react';
import { Utensils, Plus, Trash2, CheckCircle2, Layers } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { useHotelStore } from '@/store';
import type { MenuItem, RecipeIngredient } from '@/store/types';

export interface MenuItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  department: 'restaurant' | 'lounge';
  itemToEdit?: MenuItem | null;
}

export const MenuItemModal: React.FC<MenuItemModalProps> = ({
  isOpen,
  onClose,
  department,
  itemToEdit,
}) => {
  const store = useHotelStore();
  const inventory = store.inventory;

  const defaultCategory = department === 'restaurant' ? 'Entrees' : 'Signature Cocktails';

  const [name, setName] = useState('');
  const [category, setCategory] = useState(defaultCategory);
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState<number>(25);
  const [prepTime, setPrepTime] = useState<number>(15);
  const [isAvailable, setIsAvailable] = useState<boolean>(true);
  const [ingredients, setIngredients] = useState<RecipeIngredient[]>([]);

  useEffect(() => {
    if (itemToEdit) {
      setName(itemToEdit.name);
      setCategory(itemToEdit.category);
      setDescription(itemToEdit.description);
      setPrice(itemToEdit.price);
      setPrepTime(itemToEdit.preparationTimeMinutes);
      setIsAvailable(itemToEdit.isAvailable);
      setIngredients(itemToEdit.recipeIngredients || []);
    } else {
      setName('');
      setCategory(defaultCategory);
      setDescription('');
      setPrice(25);
      setPrepTime(15);
      setIsAvailable(true);
      setIngredients([]);
    }
  }, [itemToEdit, defaultCategory, isOpen]);

  const handleAddIngredientRow = () => {
    if (inventory.length === 0) return;
    const firstInv = inventory[0];
    setIngredients((prev) => [
      ...prev,
      {
        inventoryItemId: firstInv.id,
        inventoryItemName: firstInv.name,
        quantityRequired: 0.2,
        unit: firstInv.unit,
      },
    ]);
  };

  const handleUpdateIngredient = (
    index: number,
    field: keyof RecipeIngredient,
    value: any
  ) => {
    setIngredients((prev) => {
      const updated = [...prev];
      if (field === 'inventoryItemId') {
        const found = inventory.find((i) => i.id === value);
        if (found) {
          updated[index] = {
            ...updated[index],
            inventoryItemId: found.id,
            inventoryItemName: found.name,
            unit: found.unit,
          };
        }
      } else {
        updated[index] = {
          ...updated[index],
          [field]: value,
        };
      }
      return updated;
    });
  };

  const handleRemoveIngredient = (index: number) => {
    setIngredients((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || price <= 0) return;

    const id = itemToEdit ? itemToEdit.id : `${department === 'restaurant' ? 'rest' : 'lng'}-${Date.now()}`;

    const menuItem: MenuItem = {
      id,
      name: name.trim(),
      department,
      category,
      description: description.trim(),
      price,
      preparationTimeMinutes: prepTime,
      isAvailable,
      recipeIngredients: ingredients,
    };

    if (itemToEdit) {
      store.updateMenuItem(menuItem);
    } else {
      store.addMenuItem(menuItem);
    }

    onClose();
  };

  const restaurantCategories = ['Appetizers', 'Entrees', 'Desserts', 'Beverages', 'Starters', 'Mains'];
  const loungeCategories = ['Signature Cocktails', 'Fine Wines', 'Premium Spirits', 'Small Bites & Tapas'];
  const categoriesList = department === 'restaurant' ? restaurantCategories : loungeCategories;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <Utensils className="w-5 h-5 text-gold-600" />
          <span>{itemToEdit ? 'Edit Menu Item & Recipe' : 'Add New Menu Item'}</span>
        </div>
      }
      description="Configure menu specifications and link automated inventory recipe ingredient deductions."
      maxWidth="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="gold"
            onClick={handleSubmit}
            disabled={!name.trim() || price <= 0}
            className="flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{itemToEdit ? 'Save Changes' : 'Create Item'}</span>
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Name & Category */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
              Item Name *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Pan-Seared Hokkaido Scallops"
              required
              className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 bg-white"
            >
              {categoriesList.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Description */}
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
            Description
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Culinary description, preparation notes, provenance..."
            className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
          />
        </div>

        {/* Price & Prep time & Availability */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
              Price ($ USD) *
            </label>
            <input
              type="number"
              min="0.5"
              step="0.5"
              value={price}
              onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
              required
              className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500 font-bold"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
              Prep Time (mins)
            </label>
            <input
              type="number"
              min="1"
              value={prepTime}
              onChange={(e) => setPrepTime(parseInt(e.target.value, 10) || 5)}
              className="w-full px-3 py-2 text-xs border border-ivory-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-gold-500/30 focus:border-gold-500"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-charcoal-600 mb-1">
              Availability
            </label>
            <div className="flex items-center gap-2 mt-2">
              <input
                type="checkbox"
                id="isAvailable"
                checked={isAvailable}
                onChange={(e) => setIsAvailable(e.target.checked)}
                className="w-4 h-4 text-gold-600 rounded border-ivory-300 focus:ring-gold-500 cursor-pointer"
              />
              <label htmlFor="isAvailable" className="text-xs text-charcoal-800 font-medium cursor-pointer">
                Available to Order
              </label>
            </div>
          </div>
        </div>

        {/* Recipe Ingredients Sub-section */}
        <div className="pt-3 border-t border-ivory-200">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h4 className="text-xs font-serif font-bold text-charcoal-900 flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-gold-600" />
                <span>Recipe Ingredients Linkage</span>
              </h4>
              <p className="text-[11px] text-charcoal-500">
                These ingredients are automatically deducted from stock when an order is completed.
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleAddIngredientRow}
              className="text-xs flex items-center gap-1 py-1"
            >
              <Plus className="w-3 h-3" /> Add Ingredient
            </Button>
          </div>

          {ingredients.length === 0 ? (
            <div className="text-center py-4 bg-ivory-50 rounded-lg border border-dashed border-ivory-300 text-charcoal-400 text-xs">
              No recipe ingredients configured. Click "Add Ingredient" to link raw stock items.
            </div>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {ingredients.map((ing, idx) => (
                <div
                  key={idx}
                  className="flex items-center gap-2 bg-ivory-100/70 p-2 rounded-lg border border-ivory-200 text-xs"
                >
                  {/* Select Inventory Item */}
                  <select
                    value={ing.inventoryItemId}
                    onChange={(e) =>
                      handleUpdateIngredient(idx, 'inventoryItemId', e.target.value)
                    }
                    className="flex-1 px-2.5 py-1.5 text-xs border border-ivory-300 rounded bg-white focus:outline-none focus:ring-1 focus:ring-gold-500"
                  >
                    {inventory.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.name} ({inv.currentStock} {inv.unit} in stock)
                      </option>
                    ))}
                  </select>

                  {/* Quantity Required */}
                  <div className="w-24">
                    <input
                      type="number"
                      step="any"
                      min="0.001"
                      value={ing.quantityRequired}
                      onChange={(e) =>
                        handleUpdateIngredient(
                          idx,
                          'quantityRequired',
                          parseFloat(e.target.value) || 0
                        )
                      }
                      className="w-full px-2 py-1.5 text-xs border border-ivory-300 rounded bg-white text-right focus:outline-none focus:ring-1 focus:ring-gold-500"
                    />
                  </div>

                  {/* Unit label */}
                  <span className="w-12 text-center text-charcoal-600 font-medium font-mono text-[11px]">
                    {ing.unit}
                  </span>

                  {/* Remove button */}
                  <button
                    type="button"
                    onClick={() => handleRemoveIngredient(idx)}
                    className="p-1 text-charcoal-400 hover:text-danger-600 rounded transition-colors"
                    title="Remove ingredient"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
};
