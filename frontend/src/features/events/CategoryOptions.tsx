import { CATEGORIES } from './filters';

/** An option for each category, for a drop-down. */
export function CategoryOptions() {
  return CATEGORIES.map((category) => (
    <option key={category} value={category}>
      {category.charAt(0).toUpperCase() + category.slice(1)}
    </option>
  ));
}
