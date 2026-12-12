import React from 'react';
import { Building2, House, Package, PenLine, ShoppingBasket, Smartphone, Utensils, Zap } from 'lucide-react-native';

interface CategoryIconProps {
  category?: string | null;
  size?: number;
  color?: string;
}

/** A compact, consistent visual cue for catalog and history categories. */
export const CategoryIcon: React.FC<CategoryIconProps> = ({ category, size = 16, color = '#A89AFF' }) => {
  const value = (category || 'Other').trim().toLowerCase();
  if (value.includes('utility') || value.includes('electric') || value.includes('water') || value.includes('gas')) return <Zap size={size} color={color} />;
  if (value.includes('food') || value.includes('meal') || value.includes('dinner') || value.includes('lunch') || value.includes('snack')) return <Utensils size={size} color={color} />;
  if (value.includes('grocery') || value.includes('market')) return <ShoppingBasket size={size} color={color} />;
  if (value.includes('house') || value.includes('clean') || value.includes('home')) return <House size={size} color={color} />;
  if (value.includes('station') || value.includes('office') || value.includes('book')) return <PenLine size={size} color={color} />;
  if (value.includes('gadget') || value.includes('tech') || value.includes('electronic') || value.includes('product')) return <Smartphone size={size} color={color} />;
  if (value.includes('rent') || value.includes('room')) return <Building2 size={size} color={color} />;
  return <Package size={size} color={color} />;
};
