import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { HelpCircle, X, ChevronRight } from 'lucide-react';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

interface FeatureTooltipProps {
  featureId: string;
  title: string;
  content: string;
  proTip?: string;
  children: React.ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  isOpen?: boolean;
  onClose?: () => void;
}

export function FeatureTooltip({ 
  featureId, 
  title, 
  content, 
  proTip, 
  children, 
  position = 'top',
  isOpen: controlledIsOpen,
  onClose 
}: FeatureTooltipProps) {
  const [isInternalOpen, setIsInternalOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLDivElement>(null);

  const isControlled = controlledIsOpen !== undefined;
  const isOpen = isControlled ? controlledIsOpen : isInternalOpen;

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
    } else {
      const timer = setTimeout(() => setIsVisible(false), 200);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (tooltipRef.current && !tooltipRef.current.contains(e.target as Node)) {
        if (!isControlled) setIsInternalOpen(false);
        onClose?.();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen, isControlled, onClose]);

  const toggleTooltip = () => {
    if (isControlled) {
      onClose?.();
    } else {
      setIsInternalOpen(!isInternalOpen);
    }
  };

  const positionClasses = {
    top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
    bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
    left: 'right-full top-1/2 -translate-y-1/2 mr-2',
    right: 'left-full top-1/2 -translate-y-1/2 ml-2',
  };

  return (
    <div className="relative inline-block" ref={triggerRef}>
      <div onClick={toggleTooltip} className="cursor-help">
        {children}
      </div>

      <AnimatePresence>
        {isOpen && isVisible && (
          <motion.div
            ref={tooltipRef}
            initial={{ opacity: 0, scale: 0.95, y: position === 'top' ? 4 : position === 'bottom' ? -4 : 0, x: position === 'left' ? 4 : position === 'right' ? -4 : 0 }}
            animate={{ opacity: 1, scale: 1, y: 0, x: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: position === 'top' ? 4 : position === 'bottom' ? -4 : 0, x: position === 'left' ? 4 : position === 'right' ? -4 : 0 }}
            transition={{ duration: 0.15 }}
            className={cn(
              "absolute z-50 w-72 p-4 bg-white rounded-xl shadow-xl border border-gray-100",
              positionClasses[position]
            )}
          >
            <div className="absolute w-3 h-3 bg-white border-gray-100 rotate-45"
              style={{
                top: position === 'bottom' ? '-6px' : 'auto',
                bottom: position === 'top' ? '-6px' : 'auto',
                left: position === 'left' ? 'auto' : position === 'right' ? '-6px' : '50%',
                transform: position !== 'left' && position !== 'right' ? 'translateX(-50%) rotate(45deg)' : 'rotate(45deg)',
                right: position === 'right' ? 'auto' : position === 'left' ? '-6px' : '50%',
              }}
            />

            <div className="relative">
              <div className="flex items-start justify-between gap-2 mb-2">
                <h4 className="font-bold text-gray-900 text-sm">{title}</h4>
                {!isControlled && (
                  <button
                    onClick={() => setIsInternalOpen(false)}
                    className="p-1 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded transition-colors"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
              
              <p className="text-sm text-gray-600 leading-relaxed">{content}</p>

              {proTip && (
                <div className="mt-3 p-2 bg-amber-50 rounded-lg border border-amber-200">
                  <p className="text-xs text-amber-800">
                    <span className="font-bold">Pro tip:</span> {proTip}
                  </p>
                </div>
              )}

              <button className="mt-3 text-xs text-emerald-600 font-semibold hover:text-emerald-700 flex items-center gap-1">
                Learn more
                <ChevronRight size={12} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

interface FeatureSpotlightProps {
  title: string;
  children: React.ReactNode;
  className?: string;
}

export function FeatureSpotlight({ title, children, className }: FeatureSpotlightProps) {
  return (
    <div className={cn("relative group", className)}>
      {children}
      <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/5 to-teal-500/5 rounded-xl opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
    </div>
  );
}
