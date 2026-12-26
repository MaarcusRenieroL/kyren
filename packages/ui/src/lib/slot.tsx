import * as React from "react";
import { cn } from "./utils";

type AnyProps = Record<string, unknown>;

function mergeProps(slotProps: AnyProps, childProps: AnyProps): AnyProps {
  const overrideProps: AnyProps = { ...childProps };

  for (const propName of Object.keys(slotProps)) {
    const slotValue = slotProps[propName];
    const childValue = childProps[propName];

    if (/^on[A-Z]/.test(propName)) {
      if (typeof slotValue === "function" && typeof childValue === "function") {
        overrideProps[propName] = (...args: unknown[]) => {
          (childValue as (...a: unknown[]) => unknown)(...args);
          (slotValue as (...a: unknown[]) => unknown)(...args);
        };
      } else if (typeof slotValue === "function") {
        overrideProps[propName] = slotValue;
      }
    } else if (propName === "style") {
      overrideProps[propName] = {
        ...(typeof slotValue === "object" && slotValue ? slotValue : {}),
        ...(typeof childValue === "object" && childValue ? childValue : {}),
      };
    } else if (propName === "className") {
      overrideProps[propName] = cn(
        slotValue as string | undefined,
        childValue as string | undefined,
      );
    } else if (overrideProps[propName] === undefined) {
      overrideProps[propName] = slotValue;
    }
  }

  return overrideProps;
}

function composeRefs<T>(
  ...refs: Array<React.Ref<T> | undefined>
): React.RefCallback<T> {
  return (node) => {
    for (const ref of refs) {
      if (typeof ref === "function") {
        ref(node);
      } else if (ref && typeof ref === "object") {
        (ref as React.MutableRefObject<T | null>).current = node;
      }
    }
  };
}

export interface SlotProps extends React.HTMLAttributes<HTMLElement> {
  children?: React.ReactNode;
  ref?: React.Ref<HTMLElement>;
}

/** Merges props, className, style, refs, and event handlers onto a single child element. */
export function Slot({ children, ref, ...props }: SlotProps) {
  if (!React.isValidElement(children)) {
    return null;
  }

  const childElement = children as React.ReactElement<
    AnyProps & { ref?: React.Ref<HTMLElement> }
  >;
  const childProps = childElement.props;
  const merged = mergeProps(props, childProps);
  const childRef =
    (childProps.ref as React.Ref<HTMLElement> | undefined) ??
    ((childElement as unknown as { ref?: React.Ref<HTMLElement> }).ref as
      | React.Ref<HTMLElement>
      | undefined);

  if (ref || childRef) {
    merged.ref = composeRefs(ref, childRef);
  }

  return React.cloneElement(childElement, merged);
}
