import * as React from 'react';
import * as SliderPrimitive from '@radix-ui/react-slider';
import { hapticSelectionChanged } from '@/lib/haptics';

import { cn } from '@/lib/utils';

interface SliderProps extends React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> {
  haptic?: boolean | undefined;
}

const Slider = React.forwardRef<React.ElementRef<typeof SliderPrimitive.Root>, SliderProps>(
  ({ className, haptic = true, onValueChange, ...props }, ref) => {
    const lastValue = React.useRef<number | null>(null);

    const handleValueChange = async (value: number[]) => {
      // Provide haptic feedback on value changes (throttled to prevent too many triggers)
      if (haptic && value[0] !== lastValue.current) {
        lastValue.current = value[0] ?? null;
        void hapticSelectionChanged();
      }
      onValueChange?.(value);
    };

    return (
      <SliderPrimitive.Root
        ref={ref}
        className={cn('relative flex w-full touch-none select-none items-center', className)}
        onValueChange={handleValueChange}
        {...props}
      >
        <SliderPrimitive.Track className="relative h-2 w-full grow overflow-hidden rounded-full bg-secondary">
          <SliderPrimitive.Range className="absolute h-full bg-primary" />
        </SliderPrimitive.Track>
        <SliderPrimitive.Thumb className="block h-5 w-5 rounded-full border-2 border-primary bg-background ring-offset-background transition-colors focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50" />
      </SliderPrimitive.Root>
    );
  },
);
Slider.displayName = SliderPrimitive.Root.displayName;

export { Slider };
