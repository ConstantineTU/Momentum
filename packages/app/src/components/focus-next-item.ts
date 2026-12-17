/** Keeps the keyboard in a list when the item with the focus goes away. */
export function focusNextItem(control: HTMLElement): void {
  const item = control.closest("li");
  const next = item?.nextElementSibling ?? item?.previousElementSibling;
  next?.querySelector<HTMLElement>("a, button, input")?.focus();
}
