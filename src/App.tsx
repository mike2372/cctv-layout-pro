import React, { useState, useEffect, useRef } from 'react';
import { Stage, Layer, Line, Rect, Circle, Group, Text, Arc } from 'react-konva';
import { useStore, Tool, Wall, Camera, Element, CameraType } from './store/useStore';
import { snapToGrid, generateId, getAngle, getDistance, cn } from './lib/utils';
import { 
  MousePointer2, 
  Square as WallIcon, 
  Camera as CameraIcon, 
  Hand, 
  Trash2, 
  Settings, 
  Grid3X3, 
  Maximize, 
  Download,
  Layers,
  ChevronRight,
  ChevronLeft,
  X,
  Plus,
  Video,
  Disc,
  RotateCw,
  Group as GroupIcon,
  Ungroup as UngroupIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

// --- COMPONENTS ---

// 1. GRID COMPONENT
const Grid = ({ width, height, spacing }: { width: number, height: number, spacing: number }) => {
  const lines = [];
  for (let i = 0; i < width / spacing; i++) {
    lines.push(<Line key={`v-${i}`} points={[i * spacing, 0, i * spacing, height]} stroke="#1e293b" strokeWidth={1} />);
  }
  for (let i = 0; i < height / spacing; i++) {
    lines.push(<Line key={`h-${i}`} points={[0, i * spacing, width, i * spacing]} stroke="#1e293b" strokeWidth={1} />);
  }
  return <Group listening={false}>{lines}</Group>;
};

// 2. WALL ELEMENT
const WallLayer = ({ wall, onSelect, selected }: { wall: Wall, onSelect: () => void, selected: boolean }) => {
  const isDashed = wall.material === 'dashed';
  const isGlass = wall.material === 'glass';

  return (
    <Group onClick={onSelect} onTap={onSelect}>
      <Line
        points={wall.points}
        stroke={selected ? '#38bdf8' : wall.color}
        strokeWidth={wall.thickness}
        lineCap="round"
        lineJoin="round"
        dash={isDashed ? [10, 10] : undefined}
        opacity={isGlass ? 0.4 : 1}
      />
      {selected && (
        <Line
          points={wall.points}
          stroke="#38bdf8"
          strokeWidth={wall.thickness + 4}
          opacity={0.3}
          lineCap="round"
          dash={isDashed ? [10, 10] : undefined}
        />
      )}
    </Group>
  );
};

// 3. CAMERA ELEMENT
const CameraLayer = ({ 
  camera, 
  onSelect, 
  selected, 
  onUpdate,
  groups,
  elements
}: { 
  camera: Camera, 
  onSelect: (e: any) => void, 
  selected: boolean,
  onUpdate: (id: string, updates: Partial<Camera>) => void,
  groups: { id: string; elementIds: string[] }[],
  elements: Element[]
}) => {
  const handleDragUpdate = (e: any) => {
    const dx = e.target.x() - camera.x;
    const dy = e.target.y() - camera.y;

    if (dx === 0 && dy === 0) return;

    onUpdate(camera.id, { x: e.target.x(), y: e.target.y() });
    
    // Check if part of a group or if multiple are selected
    // Note: If multiple are selected, we should move all selected ones
    // But store logic is easier if we just check groups or selection state.
    const group = groups.find(g => g.elementIds.includes(camera.id));
    if (group) {
      group.elementIds.forEach(eid => {
        if (eid === camera.id) return;
        const target = elements.find(el => el.id === eid);
        if (target && target.type === 'camera') {
          onUpdate(eid, { x: (target as Camera).x + dx, y: (target as Camera).y + dy });
        }
      });
    }
  };

  const renderIcon = () => {
    const strokeColor = selected ? '#38bdf8' : '#64748b';
    const fillColor = '#1e293b';

    switch (camera.iconType) {
      case 'dome':
        return (
          <Group>
            <Circle radius={10} fill={fillColor} stroke={strokeColor} strokeWidth={2} />
            <Circle radius={6} stroke={strokeColor} strokeWidth={1} opacity={0.3} />
            <Circle radius={2} fill={strokeColor} />
          </Group>
        );
      case 'ptz':
        return (
          <Group>
            <Circle radius={10} fill={fillColor} stroke={strokeColor} strokeWidth={2} />
            <Circle radius={4} fill={strokeColor} />
            <Line points={[-6, 0, 6, 0]} stroke={strokeColor} strokeWidth={1.5} />
            <Line points={[0, -6, 0, 6]} stroke={strokeColor} strokeWidth={1.5} />
            <Circle radius={11} stroke={strokeColor} strokeWidth={1} dash={[2, 2]} />
          </Group>
        );
      case 'bullet':
      default:
        return (
          <Group>
            <Rect
              x={-8}
              y={-8}
              width={16}
              height={16}
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth={2}
              cornerRadius={4}
            />
            <Rect
              x={4}
              y={-5}
              width={12}
              height={10}
              fill={fillColor}
              stroke={strokeColor}
              strokeWidth={2}
              cornerRadius={2}
            />
            <Circle radius={3} fill={strokeColor} x={10} />
          </Group>
        );
    }
  };

  return (
    <Group 
      x={camera.x} 
      y={camera.y} 
      rotation={camera.rotation} 
      onClick={onSelect} 
      onTap={onSelect}
      draggable={selected}
      onDragMove={handleDragUpdate}
    >
      {/* FOV CONE */}
      <Arc
        innerRadius={0}
        outerRadius={camera.range}
        angle={camera.fov}
        rotation={-camera.fov / 2}
        fill={camera.color}
        opacity={selected ? 0.3 : 0.15}
        stroke={camera.color}
        strokeWidth={1}
        listening={false}
      />
      
      {/* FOV BORDER (Sides of the cone) */}
      <Line
        points={[0, 0, camera.range * Math.cos((-camera.fov / 2) * Math.PI / 180), camera.range * Math.sin((-camera.fov / 2) * Math.PI / 180)]}
        stroke={camera.color}
        strokeWidth={1}
        opacity={selected ? 0.5 : 0.2}
        listening={false}
      />
      <Line
        points={[0, 0, camera.range * Math.cos((camera.fov / 2) * Math.PI / 180), camera.range * Math.sin((camera.fov / 2) * Math.PI / 180)]}
        stroke={camera.color}
        strokeWidth={1}
        opacity={selected ? 0.5 : 0.2}
        listening={false}
      />

      {/* CAMERA BODY */}
      {renderIcon()}
      
      {/* DIRECTION INDICATOR */}
      <Line
        points={[0, 0, 20, 0]}
        stroke={selected ? '#38bdf8' : '#94a3b8'}
        strokeWidth={1}
        dash={[5, 5]}
        listening={false}
      />

      {/* LABEL (Only if selected or hovered - let's keep it simple for now) */}
      <Text 
        text={camera.name} 
        fontSize={10} 
        fill="#94a3b8" 
        y={15} 
        x={-camera.name.length * 2.5}
        listening={false}
      />
    </Group>
  );
};

// 4. MAIN APP
export default function App() {
  const { 
    elements, 
    groups,
    tool, 
    setTool, 
    selectedIds, 
    selectElements, 
    toggleSelection,
    createGroup,
    ungroup,
    addElement, 
    updateElement, 
    removeElement,
    gridSize,
    snapToGrid: shouldSnap,
    showGrid,
    setGridSize,
    setSnapToGrid,
    setShowGrid,
    clearAll
  } = useStore();

  const [dimensions, setDimensions] = useState({ width: window.innerWidth, height: window.innerHeight });
  const [isDrawing, setIsDrawing] = useState(false);
  const [newWallPoints, setNewWallPoints] = useState<number[]>([]);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [selectionRect, setSelectionRect] = useState<{ x1: number; y1: number; x2: number; y2: number } | null>(null);
  const stageRef = useRef<any>(null);

  useEffect(() => {
    const handleResize = () => setDimensions({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const handleMouseDown = (e: any) => {
    const clickedOnEmpty = e.target === e.target.getStage();
    const pos = e.target.getStage().getPointerPosition();
    let x = pos.x;
    let y = pos.y;

    if (tool === 'select') {
      if (clickedOnEmpty) {
        selectElements([]);
        setSelectionRect({ x1: x, y1: y, x2: x, y2: y });
      }
      return;
    }

    if (shouldSnap) {
      x = snapToGrid(x, gridSize);
      y = snapToGrid(y, gridSize);
    }
    // ... rest of logic

    if (tool === 'wall') {
      setIsDrawing(true);
      setNewWallPoints([x, y, x, y]);
    }

    if (tool === 'camera') {
      const newCamera: Camera = {
        id: generateId(),
        type: 'camera',
        iconType: 'bullet',
        x,
        y,
        rotation: 0,
        fov: 90,
        range: 150,
        color: '#38bdf8',
        name: `CAM-${elements.filter(e => e.type === 'camera').length + 1}`
      };
      addElement(newCamera);
    }
  };

  const handleMouseMove = (e: any) => {
    const pos = e.target.getStage().getPointerPosition();
    let x = pos.x;
    let y = pos.y;

    if (selectionRect) {
      setSelectionRect({ ...selectionRect, x2: x, y2: y });
      return;
    }

    if (!isDrawing) return;

    if (shouldSnap) {
      x = snapToGrid(x, gridSize);
      y = snapToGrid(y, gridSize);
    }

    if (tool === 'wall') {
      setNewWallPoints([newWallPoints[0], newWallPoints[1], x, y]);
    }
  };

  const handleMouseUp = () => {
    if (selectionRect) {
      const x1 = Math.min(selectionRect.x1, selectionRect.x2);
      const y1 = Math.min(selectionRect.y1, selectionRect.y2);
      const x2 = Math.max(selectionRect.x1, selectionRect.x2);
      const y2 = Math.max(selectionRect.y1, selectionRect.y2);

      const selected = elements.filter(el => {
        if (el.type === 'camera') {
          return el.x >= x1 && el.x <= x2 && el.y >= y1 && el.y <= y2;
        }
        return false; // Walls are harder to select by rect, skipping for now
      }).map(el => el.id);

      if (selected.length > 0) selectElements(selected);
      setSelectionRect(null);
      return;
    }

    if (isDrawing && tool === 'wall') {
      const wall: Wall = {
        id: generateId(),
        type: 'wall',
        points: [newWallPoints[0], newWallPoints[1], newWallPoints[2], newWallPoints[3]] as any,
        thickness: 6,
        color: '#e2e8f0',
        material: 'solid'
      };
      
      // Only add if it's not a zero-length line
      if (getDistance({ x: wall.points[0], y: wall.points[1] }, { x: wall.points[2], y: wall.points[3] }) > 5) {
        addElement(wall);
      }
      setIsDrawing(false);
      setNewWallPoints([]);
    }
  };

  const selectedElements = elements.filter(el => selectedIds.includes(el.id));
  const selectedElement = selectedElements.length === 1 ? selectedElements[0] : null;

  const handleCameraSelect = (e: any, id: string) => {
    if (e.evt.shiftKey) {
      toggleSelection(id);
    } else {
      selectElements([id]);
    }
  };

  const exportImage = () => {
    const uri = stageRef.current.toDataURL();
    const link = document.createElement('a');
    link.download = 'cctv-layout.png';
    link.href = uri;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="relative w-screen h-screen bg-slate-950 overflow-hidden flex font-sans">
      {/* --- TOOLBAR --- */}
      <div className="absolute left-6 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-3 p-1.5 bg-slate-900/90 border border-slate-800 rounded-2xl backdrop-blur-xl shadow-2xl">
        <ToolButton 
          icon={<MousePointer2 size={18} />} 
          active={tool === 'select'} 
          onClick={() => setTool('select')} 
          label="Select" 
        />
        <ToolButton 
          icon={<WallIcon size={18} />} 
          active={tool === 'wall'} 
          onClick={() => setTool('wall')} 
          label="Draw Wall" 
        />
        <ToolButton 
          icon={<CameraIcon size={18} />} 
          active={tool === 'camera'} 
          onClick={() => setTool('camera')} 
          label="Place Camera" 
        />
        <div className="h-px bg-slate-800 mx-2 my-1" />
        <ToolButton 
          icon={<Trash2 size={18} />} 
          active={tool === 'eraser'} 
          onClick={() => {
            if (selectedIds.length > 0) {
              selectedIds.forEach(id => removeElement(id));
            } else {
              setTool('eraser');
            }
          }} 
          label="Delete" 
          danger
        />
        {selectedIds.length > 1 && (
          <>
            <div className="h-px bg-slate-800 mx-2 my-1" />
            <ToolButton 
              icon={<GroupIcon size={18} />} 
              active={false} 
              onClick={createGroup} 
              label="Group Elements" 
            />
          </>
        )}
      </div>

      {/* --- TOP ACTIONS --- */}
      <div className="absolute top-6 left-1/2 -translate-x-1/2 z-20 flex gap-2 items-center px-4 py-2 bg-slate-900/80 border border-slate-800 rounded-full backdrop-blur-md">
        <button 
          onClick={exportImage}
          className="p-2 hover:bg-slate-800 rounded-full transition-colors text-slate-400 hover:text-white"
          title="Export Image"
        >
          <Download size={18} />
        </button>
        <div className="w-px h-4 bg-slate-800" />
        <button 
          onClick={() => setShowGrid(!showGrid)}
          className={cn("p-2 rounded-full transition-all flex items-center gap-2 px-3", showGrid ? "bg-sky-500/10 text-sky-400" : "text-slate-400 hover:bg-slate-800")}
        >
          <Grid3X3 size={18} />
          <span className="text-xs font-medium">Grid</span>
        </button>
        <button 
          onClick={() => setSnapToGrid(!shouldSnap)}
          className={cn("p-2 rounded-full transition-all flex items-center gap-2 px-3", shouldSnap ? "bg-sky-500/10 text-sky-400" : "text-slate-400 hover:bg-slate-800")}
        >
          <Maximize size={18} />
          <span className="text-xs font-medium">Snap</span>
        </button>
        <div className="w-px h-4 bg-slate-800" />
        <button 
          onClick={clearAll}
          className="p-2 hover:bg-red-500/10 hover:text-red-400 rounded-full transition-colors text-slate-400"
          title="Clear All"
        >
          <X size={18} />
        </button>
      </div>

      {/* --- MAIN EDITOR --- */}
      <div className="flex-1 h-full cursor-crosshair">
        <Stage
          ref={stageRef}
          width={dimensions.width}
          height={dimensions.height}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          className="bg-slate-950"
        >
          <Layer>
            {showGrid && <Grid width={dimensions.width} height={dimensions.height} spacing={gridSize} />}
            
            {/* WALLS */}
            {elements.filter(e => e.type === 'wall').map((wall: any) => (
              <WallLayer 
                key={wall.id} 
                wall={wall} 
                selected={selectedIds.includes(wall.id)}
                onSelect={() => selectElements([wall.id])}
              />
            ))}

            {/* CURSOR PREVIEW */}
            {isDrawing && tool === 'wall' && (
              <Line
                points={newWallPoints}
                stroke="#38bdf8"
                strokeWidth={6}
                opacity={0.5}
                lineCap="round"
              />
            )}

            {/* CAMERAS */}
            {elements.filter(e => e.type === 'camera').map((camera: any) => (
              <CameraLayer 
                key={camera.id} 
                camera={camera} 
                selected={selectedIds.includes(camera.id)}
                onSelect={(e) => handleCameraSelect(e, camera.id)}
                onUpdate={updateElement}
                groups={groups}
                elements={elements}
              />
            ))}

            {/* SELECTION RECTANGLE */}
            {selectionRect && (
              <Rect
                x={Math.min(selectionRect.x1, selectionRect.x2)}
                y={Math.min(selectionRect.y1, selectionRect.y2)}
                width={Math.abs(selectionRect.x2 - selectionRect.x1)}
                height={Math.abs(selectionRect.y2 - selectionRect.y1)}
                fill="rgba(56, 189, 248, 0.1)"
                stroke="#38bdf8"
                strokeWidth={1}
                dash={[5, 2]}
              />
            )}
          </Layer>
        </Stage>
      </div>

      {/* --- SIDEBAR / PROPERTIES --- */}
      <AnimatePresence>
        {sidebarOpen && (
          <motion.div
            initial={{ x: 300 }}
            animate={{ x: 0 }}
            exit={{ x: 300 }}
            className="absolute right-0 top-0 h-full w-72 z-30 bg-slate-900 border-l border-slate-800 flex flex-col"
          >
            <div className="p-6 border-bottom border-slate-800 flex justify-between items-center bg-slate-900/50">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                {selectedIds.length > 1 ? 'Batch Edit' : 'Properties'}
              </h2>
              <button 
                onClick={() => setSidebarOpen(false)}
                className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-500"
              >
                <ChevronRight size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-8">
              {selectedIds.length === 0 ? (
                <div className="text-center py-12 space-y-4">
                  <div className="w-12 h-12 bg-slate-800 rounded-2xl flex items-center justify-center mx-auto text-slate-600">
                    <MousePointer2 size={24} />
                  </div>
                  <p className="text-slate-500 text-sm">Select elements to edit</p>
                </div>
              ) : selectedIds.length > 1 ? (
                <div className="space-y-6">
                  <PropertyField label={`${selectedIds.length} Elements Selected`}>
                    <p className="text-xs text-slate-500">Grouped items will move and rotate together.</p>
                  </PropertyField>

                  {/* Batch Rotation */}
                  <PropertyField label="Batch Rotation">
                    <input 
                      type="range" 
                      min="0" 
                      max="360" 
                      value={(selectedElements[0] as Camera).rotation || 0} 
                      onChange={(e) => {
                        const newRot = parseInt(e.target.value);
                        selectedIds.forEach(id => {
                          const el = elements.find(e => e.id === id);
                          if (el?.type === 'camera') {
                            updateElement(id, { rotation: newRot });
                          }
                        });
                      }}
                      className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500"
                    />
                  </PropertyField>

                  {/* Check if all selected belong to same group for ungrouping */}
                  {groups.some(g => selectedIds.every(sid => g.elementIds.includes(sid)) && g.elementIds.length === selectedIds.length) ? (
                    <button 
                      onClick={() => {
                        const group = groups.find(g => selectedIds.every(sid => g.elementIds.includes(sid)));
                        if (group) ungroup(group.id);
                      }}
                      className="w-full py-2 bg-slate-800 border border-slate-700 rounded-lg text-xs font-medium text-slate-300 hover:bg-slate-700 transition-colors flex items-center justify-center gap-2"
                    >
                      <UngroupIcon size={14} />
                      Ungroup Units
                    </button>
                  ) : (
                    <button 
                      onClick={createGroup}
                      className="w-full py-2 bg-sky-500 border border-sky-400 text-white rounded-lg text-xs font-medium hover:bg-sky-400 transition-colors flex items-center justify-center gap-2"
                    >
                      <GroupIcon size={14} />
                      Group Units
                    </button>
                  )
                  }

                  <div className="pt-6 border-t border-slate-800/50">
                    <PropertyField label="Batch Actions">
                       <button 
                        onClick={() => selectedIds.forEach(id => removeElement(id))}
                        className="w-full py-2 bg-red-500/10 border border-red-500/20 text-red-500 rounded-lg text-xs font-medium hover:bg-red-500 hover:text-white transition-all flex items-center justify-center gap-2"
                      >
                        <Trash2 size={14} />
                        Delete Selection
                      </button>
                    </PropertyField>
                  </div>
                </div>
              ) : selectedElement?.type === 'camera' ? (
                <div className="space-y-8">
                  <div className="space-y-4">
                    <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">Identification</h3>
                    <PropertyField label="Camera Name">
                      <input 
                        type="text" 
                        value={selectedElement.name} 
                        placeholder="e.g. Front Entrance"
                        onChange={(e) => updateElement(selectedElement.id, { name: e.target.value })}
                        className="w-full bg-slate-800 border border-slate-700 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/20 transition-all placeholder:text-slate-600"
                      />
                    </PropertyField>
                    
                    <PropertyField label="Camera Type">
                      <div className="flex flex-col gap-3">
                        {/* Radio Button Group */}
                        <div className="grid grid-cols-3 gap-2">
                          {[
                            { id: 'bullet', label: 'Bullet', Icon: Video },
                            { id: 'dome', label: 'Dome', Icon: Disc },
                            { id: 'ptz', label: 'PTZ', Icon: RotateCw },
                          ].map(({ id, label, Icon }) => (
                            <button
                              key={id}
                              onClick={() => updateElement(selectedElement.id, { iconType: id as CameraType })}
                              className={cn(
                                "flex flex-col items-center gap-2 p-3 rounded-xl border transition-all relative overflow-hidden group",
                                (selectedElement as Camera).iconType === id
                                  ? "bg-sky-500/10 border-sky-500 text-sky-400 shadow-[0_0_15px_-3px_rgba(14,165,233,0.2)]"
                                  : "bg-slate-800/50 border-slate-700/50 text-slate-500 hover:border-slate-600 hover:bg-slate-800"
                              )}
                            >
                              <Icon size={18} className={cn("transition-transform group-hover:scale-110", (selectedElement as Camera).iconType === id && "animate-pulse")} />
                              <span className="text-[10px] font-bold uppercase tracking-tight">{label}</span>
                              {(selectedElement as Camera).iconType === id && (
                                <motion.div 
                                  layoutId="activeCameraType"
                                  className="absolute inset-0 border-2 border-sky-500 pointer-events-none rounded-xl"
                                  transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                                />
                              )}
                            </button>
                          ))}
                        </div>
                        
                        {/* Alternative Dropdown selector */}
                        <div className="relative">
                          <select 
                            value={(selectedElement as Camera).iconType}
                            onChange={(e) => updateElement(selectedElement.id, { iconType: e.target.value as CameraType })}
                            className="w-full bg-slate-800/50 border border-slate-700/50 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-sky-500 focus:ring-1 focus:ring-sky-500/20 transition-all text-slate-300 appearance-none cursor-pointer"
                          >
                            <option value="bullet">Bullet Unit</option>
                            <option value="dome">Dome Unit</option>
                            <option value="ptz">PTZ Surveillance</option>
                          </select>
                          <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-slate-500">
                            <Plus size={14} className="rotate-45" />
                          </div>
                        </div>
                      </div>
                    </PropertyField>
                  </div>

                  <div className="space-y-5 pt-6 border-t border-slate-800/50">
                    <h3 className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em]">Lens & Coverage</h3>
                    
                    <PropertyField label={`Rotation (${selectedElement.rotation}°)`}>
                      <input 
                        type="range" 
                        min="0" 
                        max="360" 
                        value={selectedElement.rotation} 
                        onChange={(e) => updateElement(selectedElement.id, { rotation: parseInt(e.target.value) })}
                        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500"
                      />
                    </PropertyField>

                    <PropertyField label={`Field of View (${selectedElement.fov}°)`}>
                      <input 
                        type="range" 
                        min="10" 
                        max="180" 
                        value={selectedElement.fov} 
                        onChange={(e) => updateElement(selectedElement.id, { fov: parseInt(e.target.value) })}
                        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500"
                      />
                    </PropertyField>

                    <PropertyField label={`Detection Range (${selectedElement.range}px)`}>
                      <input 
                        type="range" 
                        min="50" 
                        max="500" 
                        value={selectedElement.range} 
                        onChange={(e) => updateElement(selectedElement.id, { range: parseInt(e.target.value) })}
                        className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500"
                      />
                    </PropertyField>

                    <PropertyField label="Unit Theme">
                      <div className="flex gap-2">
                        {['#38bdf8', '#f87171', '#4ade80', '#fbbf24', '#c084fc'].map(color => (
                          <button
                            key={color}
                            onClick={() => updateElement(selectedElement.id, { color })}
                            className={cn(
                              "w-8 h-8 rounded-full border-2 transition-transform hover:scale-110",
                              selectedElement.color === color ? "border-white" : "border-transparent"
                            )}
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                    </PropertyField>
                  </div>
                </div>
              ) : (
                <div className="space-y-6">
                  <PropertyField label="Wall Thickness">
                    <input 
                      type="range" 
                      min="2" 
                      max="20" 
                      value={(selectedElement as Wall).thickness} 
                      onChange={(e) => updateElement(selectedElement.id, { thickness: parseInt(e.target.value) })}
                      className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-500"
                    />
                  </PropertyField>

                  <PropertyField label="Material">
                    <div className="grid grid-cols-1 gap-2">
                      {(['solid', 'glass', 'dashed'] as const).map((mat) => (
                        <button
                          key={mat}
                          onClick={() => updateElement(selectedElement.id, { material: mat })}
                          className={cn(
                            "px-3 py-2 rounded-lg text-xs font-medium border transition-all text-left capitalize",
                            (selectedElement as Wall).material === mat 
                              ? "bg-sky-500/10 border-sky-500 text-sky-400" 
                              : "bg-slate-800 border-slate-700 text-slate-400 hover:border-slate-600"
                          )}
                        >
                          {mat}
                        </button>
                      ))}
                    </div>
                  </PropertyField>

                  <PropertyField label="Wall Color">
                    <div className="flex flex-wrap gap-2">
                      {['#e2e8f0', '#94a3b8', '#64748b', '#475569', '#334155', '#38bdf8', '#fb7185'].map(color => (
                        <button
                          key={color}
                          onClick={() => updateElement(selectedElement.id, { color })}
                          className={cn(
                            "w-8 h-8 rounded-lg border-2 transition-transform hover:scale-110",
                            (selectedElement as Wall).color === color ? "border-white" : "border-transparent"
                          )}
                          style={{ backgroundColor: color }}
                        />
                      ))}
                    </div>
                  </PropertyField>
                </div>
              )}

              <div className="pt-8 border-t border-slate-800">
                <h3 className="text-xs font-semibold text-slate-500 uppercase mb-6 tracking-wider">Canvas Settings</h3>
                <div className="space-y-6">
                  <PropertyField label={`Grid Size (${gridSize}px)`}>
                    <input 
                      type="range" 
                      min="10" 
                      max="100" 
                      step="10"
                      value={gridSize} 
                      onChange={(e) => setGridSize(parseInt(e.target.value))}
                      className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-sky-600"
                    />
                  </PropertyField>

                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Show Grid</span>
                    <button 
                      onClick={() => setShowGrid(!showGrid)}
                      className={cn(
                        "w-10 h-5 rounded-full transition-colors relative focus:outline-none",
                        showGrid ? "bg-sky-500" : "bg-slate-700"
                      )}
                    >
                      <div className={cn(
                        "absolute top-1 w-3 h-3 bg-white rounded-full transition-all",
                        showGrid ? "left-6" : "left-1"
                      )} />
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Snap to Grid</span>
                    <button 
                      onClick={() => setSnapToGrid(!shouldSnap)}
                      className={cn(
                        "w-10 h-5 rounded-full transition-colors relative focus:outline-none",
                        shouldSnap ? "bg-sky-500" : "bg-slate-700"
                      )}
                    >
                      <div className={cn(
                        "absolute top-1 w-3 h-3 bg-white rounded-full transition-all",
                        shouldSnap ? "left-6" : "left-1"
                      )} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Delete element at bottom if selected */}
            {selectedIds.length === 1 && (
              <div className="p-6 bg-slate-900/80 border-t border-slate-800">
                <button 
                  onClick={() => removeElement(selectedIds[0])}
                  className="w-full py-3 bg-red-500/10 text-red-400 hover:bg-red-500 border border-red-500/20 hover:text-white rounded-xl text-sm font-medium transition-all flex items-center justify-center gap-2"
                >
                  <Trash2 size={16} />
                  Remove Element
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {!sidebarOpen && (
        <button 
          onClick={() => setSidebarOpen(true)}
          className="absolute right-6 top-1/2 -translate-y-1/2 z-20 p-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-400 hover:text-white"
        >
          <ChevronLeft size={20} />
        </button>
      )}

      {/* --- INSTRUCTIONS --- */}
      <div className="absolute bottom-6 left-1/2 -translate-x-1/2 text-slate-500 text-[10px] font-mono tracking-widest uppercase pointer-events-none">
        {tool === 'wall' ? 'Click and drag to draw walls' : tool === 'camera' ? 'Click to place surveillance unit' : 'Middle-click or Alt-drag to pan'}
      </div>
    </div>
  );
}

// --- SUBCOMPONENTS ---

function ToolButton({ icon, active, onClick, label, danger }: { icon: React.ReactNode, active: boolean, onClick: () => void, label: string, danger?: boolean }) {
  return (
    <button
      onClick={onClick}
      className={cn(
        "group relative p-3 rounded-xl transition-all duration-200",
        active 
          ? (danger ? "bg-red-500 text-white shadow-lg shadow-red-500/20" : "bg-sky-500 text-white shadow-lg shadow-sky-500/20") 
          : "text-slate-400 hover:bg-slate-800 hover:text-slate-200"
      )}
    >
      {icon}
      <span className="absolute left-14 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-900 border border-slate-800 text-[10px] uppercase tracking-wider font-bold py-1 px-2 rounded whitespace-nowrap pointer-events-none">
        {label}
      </span>
    </button>
  );
}

function PropertyField({ label, children }: { label: string | React.ReactNode, children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label className="text-[10px] font-bold uppercase tracking-widest text-slate-500 block">
        {label}
      </label>
      {children}
    </div>
  );
}
