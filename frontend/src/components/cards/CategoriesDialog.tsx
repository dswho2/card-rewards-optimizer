'use client';

import CategoryIcon from '@/components/CategoryIcon';
import Modal from '@/components/ui/Modal';
import SortableList from '@/components/ui/SortableList';
import Switch from '@/components/ui/Switch';
import { Button } from '@/components/ui/button';
import { categoryLabel } from '@/lib/cards';
import { cn } from '@/lib/utils';
import { allCategories, usePreferences } from '@/store/usePreferences';

export default function CategoriesDialog({ onClose }: { onClose: () => void }) {
  const order = usePreferences((s) => s.categoryOrder);
  const hidden = usePreferences((s) => s.hiddenCategories);
  const setOrder = usePreferences((s) => s.setCategoryOrder);
  const toggle = usePreferences((s) => s.toggleCategory);
  const reset = usePreferences((s) => s.resetCategories);

  return (
    <Modal title="Your categories" onClose={onClose}>
      <div className="-mx-6 modal-scroll px-6">
        <p className="mb-4 text-muted">Show the ones you spend on. Drag to reorder.</p>
        <SortableList
          id="categories"
          items={allCategories(order)}
          keyOf={(category) => category}
          nameOf={categoryLabel}
          onReorder={setOrder}
        >
          {(category) => {
            const shown = !hidden.includes(category);
            return (
              <>
                <CategoryIcon category={category} className="size-5 shrink-0 text-muted" />
                <span className={cn('flex-1 transition-colors', !shown && 'text-muted')}>{categoryLabel(category)}</span>
                <Switch checked={shown} onChange={() => toggle(category)} label={`Show ${categoryLabel(category)}`} />
              </>
            );
          }}
        </SortableList>
      </div>
      <div className="mt-6 flex justify-between gap-3">
        <Button variant="ghost" className="-ml-3 px-3" onClick={reset}>Reset</Button>
        <Button onClick={onClose}>Done</Button>
      </div>
    </Modal>
  );
}
