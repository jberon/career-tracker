import { useDroppable } from "@dnd-kit/core";

export function DroppableColumn({ 
  id, 
  children 
}: { 
  id: string; 
  children: React.ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({ id });

  return (
    <div 
      ref={setNodeRef}
      className={`flex flex-col bg-muted/30 rounded-b-md min-h-[400px] transition-colors ${
        isOver ? 'bg-primary/10 ring-2 ring-primary ring-inset' : ''
      }`}
    >
      {isOver && (
        <div className="p-3 border-2 border-dashed border-primary/50 rounded-md m-2 mb-0 bg-primary/5 text-center text-sm text-primary font-medium">
          Drop here
        </div>
      )}
      <div className="space-y-2 p-2 flex-1">
        {children}
      </div>
    </div>
  );
}
