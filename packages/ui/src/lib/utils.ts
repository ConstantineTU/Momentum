import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

// eslint-disable-next-line id-length -- primitives added by the shadcn CLI call `cn`
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
