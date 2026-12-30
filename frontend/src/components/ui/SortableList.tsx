'use client';

import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent, type Modifier,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { GripVertical } from 'lucide-react';
import { cn } from '@/lib/utils';

const upAndDownOnly: Modifier = ({ transform }) => ({ ...transform, x: 0 });

interface SortableListProps<T> {
  id: string;
  items: T[];
  keyOf: (item: T) => string;
  nameOf: (item: T) => string;
  onReorder: (items: T[]) => void;
  children: (item: T) => React.ReactNode;
}

function Row({ id, name, children }: { id: string; name: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn('relative flex items-center gap-2 rounded-2xl', isDragging && 'z-10 bg-raised shadow-xl')}
    >
      <button
        type="button"
        ref={setActivatorNodeRef}
        {...attributes}
        {...listeners}
        aria-label={`Move ${name}`}
        className="grid h-11 w-9 shrink-0 cursor-grab touch-none place-items-center rounded-xl text-muted transition hover:text-foreground active:cursor-grabbing"
      >
        <GripVertical className="size-5" />
      </button>
      {children}
    </li>
  );
}

/** A list put in order by dragging a row's handle, or with the arrow keys once it is picked up. */
export default function SortableList<T>({ id, items, keyOf, nameOf, onReorder, children }: SortableListProps<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const indexOf = (key: string | number) => items.findIndex((item) => keyOf(item) === key);
    onReorder(arrayMove(items, indexOf(active.id), indexOf(over.id)));
  };

  return (
    <DndContext id={id} sensors={sensors} collisionDetection={closestCenter} modifiers={[upAndDownOnly]} onDragEnd={handleDragEnd}>
      <SortableContext items={items.map(keyOf)} strategy={verticalListSortingStrategy}>
        <ul className="flex flex-col gap-1">
          {items.map((item) => (
            <Row key={keyOf(item)} id={keyOf(item)} name={nameOf(item)}>{children(item)}</Row>
          ))}
        </ul>
      </SortableContext>
    </DndContext>
  );
}
