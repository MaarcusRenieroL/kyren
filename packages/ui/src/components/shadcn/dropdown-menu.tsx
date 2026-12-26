"use client";

import * as React from "react";
import {
  Button as AriaButton,
  Header,
  Menu,
  MenuItem,
  MenuSection,
  MenuTrigger,
  Popover,
  Pressable,
  Separator,
  SubmenuTrigger,
  type MenuItemProps,
  type MenuProps,
  type PopoverProps,
} from "react-aria-components";
import { CheckIcon, ChevronRightIcon } from "lucide-react";

import { cn } from "@kyren/ui/lib/utils";

function mapPlacement(
  side: "top" | "right" | "bottom" | "left" = "bottom",
  align: "start" | "center" | "end" = "start",
): PopoverProps["placement"] {
  if (align === "center") return side;
  return `${side} ${align}` as PopoverProps["placement"];
}

function DropdownMenu({
  open,
  defaultOpen,
  onOpenChange,
  children,
}: {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  modal?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <MenuTrigger
      isOpen={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
    >
      {children}
    </MenuTrigger>
  );
}

function DropdownMenuPortal({ children }: { children?: React.ReactNode }) {
  return <>{children}</>;
}

function DropdownMenuTrigger({
  asChild = false,
  disabled,
  children,
  ...props
}: React.ComponentProps<"button"> & { asChild?: boolean }) {
  if (asChild && React.isValidElement(children)) {
    return (
      <Pressable>
        {
          children as React.ReactElement<
            React.DOMAttributes<HTMLElement>,
            string
          >
        }
      </Pressable>
    );
  }

  return (
    <AriaButton
      data-slot="dropdown-menu-trigger"
      isDisabled={disabled}
      {...(props as Omit<
        React.ComponentProps<typeof AriaButton>,
        "children" | "isDisabled"
      >)}
    >
      {children}
    </AriaButton>
  );
}

function DropdownMenuContent({
  className,
  align = "start",
  side = "bottom",
  sideOffset = 4,
  onCloseAutoFocus,
  children,
  ...props
}: Omit<MenuProps<object>, "children" | "className"> & {
  className?: string;
  align?: "start" | "center" | "end";
  side?: "top" | "right" | "bottom" | "left";
  sideOffset?: number;
  onCloseAutoFocus?: (event: Event) => void;
  children?: React.ReactNode;
}) {
  void onCloseAutoFocus;
  const observerRef = React.useRef<MutationObserver | null>(null);
  const handleMenuRef = React.useCallback((node: HTMLDivElement | null) => {
    observerRef.current?.disconnect();
    observerRef.current = null;
    if (!node) return;
    const syncRoles = () => {
      node
        .querySelectorAll('[data-slot="dropdown-menu-checkbox-item"]')
        .forEach((el) => {
          if (el.getAttribute("role") !== "menuitemcheckbox") {
            el.setAttribute("role", "menuitemcheckbox");
          }
        });
      node
        .querySelectorAll('[data-slot="dropdown-menu-radio-item"]')
        .forEach((el) => {
          if (el.getAttribute("role") !== "menuitemradio") {
            el.setAttribute("role", "menuitemradio");
          }
        });
    };
    syncRoles();
    const observer = new MutationObserver(syncRoles);
    observer.observe(node, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["role"],
    });
    observerRef.current = observer;
  }, []);

  return (
    <Popover
      data-slot="dropdown-menu-popover"
      placement={mapPlacement(side, align)}
      offset={sideOffset}
      className={cn(
        "z-50 min-w-32 overflow-x-hidden overflow-y-auto rounded-xl bg-popover p-1 text-popover-foreground shadow-md ring-1 ring-border-default outline-hidden duration-[var(--duration-base)] entering:animate-in entering:fade-in-0 entering:zoom-in-95 exiting:animate-out exiting:fade-out-0 exiting:zoom-out-95",
        className,
      )}
    >
      <Menu
        ref={handleMenuRef}
        data-slot="dropdown-menu-content"
        className="outline-none"
        {...props}
      >
        {children}
      </Menu>
    </Popover>
  );
}

function DropdownMenuGroup({
  ...props
}: React.ComponentProps<typeof MenuSection>) {
  return <MenuSection data-slot="dropdown-menu-group" {...props} />;
}

function DropdownMenuItem({
  className,
  inset,
  variant = "default",
  asChild = false,
  disabled,
  isDisabled,
  onClick,
  onSelect,
  onAction,
  children,
  ...props
}: Omit<
  MenuItemProps,
  "value" | "onAction" | "isDisabled" | "onClick" | "children"
> & {
  inset?: boolean;
  variant?: "default" | "destructive";
  asChild?: boolean;
  disabled?: boolean;
  isDisabled?: boolean;
  onClick?: (e: React.MouseEvent<HTMLDivElement>) => void;
  onSelect?: (event: Event) => void;
  onAction?: () => void;
  children?: React.ReactNode;
}) {
  const childEl =
    asChild && React.isValidElement(children)
      ? (children as React.ReactElement<{
          href?: string;
          onClick?: (e: React.MouseEvent<HTMLElement>) => void;
          children?: React.ReactNode;
        }>)
      : null;

  return (
    <MenuItem
      data-slot="dropdown-menu-item"
      data-inset={inset}
      data-variant={variant}
      isDisabled={isDisabled ?? disabled}
      href={childEl?.props.href}
      onAction={() => {
        onAction?.();
        onSelect?.(new Event("select"));
        if (childEl?.props.onClick) {
          childEl.props.onClick({
            preventDefault() {},
            stopPropagation() {},
          } as unknown as React.MouseEvent<HTMLElement>);
        }
        if (onClick) {
          onClick({
            preventDefault() {},
            stopPropagation() {},
          } as unknown as React.MouseEvent<HTMLDivElement>);
        }
      }}
      className={cn(
        "group/dropdown-menu-item relative flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm transition-colors outline-hidden select-none hover:bg-accent hover:text-accent-foreground data-hovered:bg-accent data-hovered:text-accent-foreground focus:bg-accent focus:text-accent-foreground data-focused:bg-accent data-focused:text-accent-foreground not-data-[variant=destructive]:data-focused:**:text-accent-foreground not-data-[variant=destructive]:data-hovered:**:text-accent-foreground data-inset:pl-7 data-[variant=destructive]:text-destructive data-[variant=destructive]:hover:bg-destructive/10 data-[variant=destructive]:data-hovered:bg-destructive/10 data-[variant=destructive]:data-hovered:text-destructive data-[variant=destructive]:data-focused:bg-destructive/10 data-[variant=destructive]:data-focused:text-destructive dark:data-[variant=destructive]:data-hovered:bg-destructive/20 dark:data-[variant=destructive]:data-focused:bg-destructive/20 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 data-[variant=destructive]:*:[svg]:text-destructive",
        className,
      )}
      {...props}
    >
      {childEl ? childEl.props.children : children}
    </MenuItem>
  );
}

function DropdownMenuCheckboxItem({
  className,
  children,
  checked = false,
  onCheckedChange,
  onSelect,
  inset,
  disabled,
  isDisabled,
  ...props
}: Omit<MenuItemProps, "value" | "onAction" | "isDisabled" | "children"> & {
  inset?: boolean;
  checked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  onSelect?: (event: Event) => void;
  disabled?: boolean;
  isDisabled?: boolean;
  children?: React.ReactNode;
}) {
  const itemRef = React.useRef<HTMLDivElement | null>(null);

  React.useLayoutEffect(() => {
    const node = itemRef.current;
    if (!node) return;
    node.setAttribute("role", "menuitemcheckbox");
    node.setAttribute("aria-checked", String(checked));
  }, [checked]);

  return (
    <MenuItem
      ref={itemRef}
      data-slot="dropdown-menu-checkbox-item"
      data-inset={inset}
      aria-checked={checked}
      isDisabled={isDisabled ?? disabled}
      onAction={() => {
        onSelect?.(new Event("select"));
        onCheckedChange?.(!checked);
      }}
      className={cn(
        "relative flex cursor-pointer items-center gap-1.5 rounded-lg py-1.5 pr-8 pl-1.5 text-sm transition-colors outline-hidden select-none hover:bg-accent hover:text-accent-foreground data-hovered:bg-accent data-hovered:text-accent-foreground focus:bg-accent focus:text-accent-foreground data-focused:bg-accent data-focused:text-accent-foreground data-inset:pl-7 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      <span
        className="pointer-events-none absolute right-2 flex items-center justify-center"
        data-slot="dropdown-menu-checkbox-item-indicator"
      >
        {checked ? <CheckIcon /> : null}
      </span>
      {children}
    </MenuItem>
  );
}

const RadioMenuContext = React.createContext<{
  value?: string;
  onValueChange?: (value: string) => void;
} | null>(null);

function DropdownMenuRadioGroup({
  value,
  onValueChange,
  children,
  ...props
}: React.ComponentProps<typeof MenuSection> & {
  value?: string;
  onValueChange?: (value: string) => void;
}) {
  return (
    <RadioMenuContext.Provider value={{ value, onValueChange }}>
      <MenuSection data-slot="dropdown-menu-radio-group" {...props}>
        {children}
      </MenuSection>
    </RadioMenuContext.Provider>
  );
}

function DropdownMenuRadioItem({
  className,
  children,
  value,
  inset,
  onSelect,
  disabled,
  isDisabled,
  ...props
}: Omit<MenuItemProps, "value" | "onAction" | "isDisabled" | "children"> & {
  value: string;
  inset?: boolean;
  onSelect?: (event: Event) => void;
  disabled?: boolean;
  isDisabled?: boolean;
  children?: React.ReactNode;
}) {
  const ctx = React.useContext(RadioMenuContext);
  const checked = ctx?.value === value;

  return (
    <MenuItem
      data-slot="dropdown-menu-radio-item"
      data-inset={inset}
      aria-checked={checked}
      isDisabled={isDisabled ?? disabled}
      onAction={() => {
        onSelect?.(new Event("select"));
        ctx?.onValueChange?.(value);
      }}
      className={cn(
        "relative flex cursor-pointer items-center gap-1.5 rounded-lg py-1.5 pr-8 pl-1.5 text-sm transition-colors outline-hidden select-none hover:bg-accent hover:text-accent-foreground data-hovered:bg-accent data-hovered:text-accent-foreground focus:bg-accent focus:text-accent-foreground data-focused:bg-accent data-focused:text-accent-foreground data-inset:pl-7 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      <span
        className="pointer-events-none absolute right-2 flex items-center justify-center"
        data-slot="dropdown-menu-radio-item-indicator"
      >
        {checked ? <CheckIcon /> : null}
      </span>
      {children}
    </MenuItem>
  );
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<"div"> & {
  inset?: boolean;
}) {
  return (
    <Header
      data-slot="dropdown-menu-label"
      data-inset={inset}
      className={cn(
        "px-1.5 py-1 text-xs font-medium text-muted-foreground data-inset:pl-7",
        className,
      )}
      {...(props as React.ComponentProps<typeof Header>)}
    />
  );
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof Separator>) {
  return (
    <Separator
      data-slot="dropdown-menu-separator"
      className={cn("-mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  );
}

function DropdownMenuShortcut({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="dropdown-menu-shortcut"
      className={cn(
        "ml-auto text-xs tracking-widest text-muted-foreground group-focus/dropdown-menu-item:text-accent-foreground",
        className,
      )}
      {...props}
    />
  );
}

function DropdownMenuSub({ children }: { children?: React.ReactNode }) {
  const items = React.Children.toArray(children) as [
    React.ReactElement,
    React.ReactElement,
  ];
  return <SubmenuTrigger>{items}</SubmenuTrigger>;
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: Omit<MenuItemProps, "children"> & {
  inset?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <MenuItem
      data-slot="dropdown-menu-sub-trigger"
      data-inset={inset}
      className={cn(
        "flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm transition-colors outline-hidden select-none hover:bg-accent hover:text-accent-foreground data-hovered:bg-accent data-hovered:text-accent-foreground focus:bg-accent focus:text-accent-foreground data-focused:bg-accent data-focused:text-accent-foreground data-inset:pl-7 data-open:bg-accent data-open:text-accent-foreground [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      {children}
      <ChevronRightIcon className="ml-auto" />
    </MenuItem>
  );
}

function DropdownMenuSubContent({
  className,
  children,
  ...props
}: Omit<MenuProps<object>, "children" | "className"> & {
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Popover
      data-slot="dropdown-menu-sub-popover"
      className={cn(
        "z-50 min-w-32 overflow-hidden rounded-xl bg-popover p-1 text-popover-foreground shadow-lg ring-1 ring-border-default outline-none entering:animate-in entering:fade-in-0 entering:zoom-in-95 exiting:animate-out exiting:fade-out-0 exiting:zoom-out-95",
        className,
      )}
    >
      <Menu
        data-slot="dropdown-menu-sub-content"
        className="outline-none"
        {...props}
      >
        {children}
      </Menu>
    </Popover>
  );
}

export {
  DropdownMenu,
  DropdownMenuPortal,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
};
