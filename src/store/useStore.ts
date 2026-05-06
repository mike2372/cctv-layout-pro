import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { generateId } from '../lib/utils';

export type Tool = 'select' | 'wall' | 'camera' | 'pan' | 'eraser';

export interface Point {
  x: number;
  y: number;
}

export interface Wall {
  id: string;
  type: 'wall';
  points: [number, number, number, number]; // [x1, y1, x2, y2]
  thickness: number;
  color: string;
  material: 'solid' | 'glass' | 'dashed';
}

export type CameraType = 'bullet' | 'dome' | 'ptz';

export interface Camera {
  id: string;
  type: 'camera';
  iconType: CameraType;
  x: number;
  y: number;
  rotation: number; // degrees
  fov: number; // degrees
  range: number; // pixels
  color: string;
  name: string;
}

export type Element = Wall | Camera;

interface State {
  elements: Element[];
  selectedIds: string[];
  groups: { id: string; elementIds: string[] }[];
  tool: Tool;
  gridSize: number;
  snapToGrid: boolean;
  showGrid: boolean;
  
  // Actions
  setTool: (tool: Tool) => void;
  addElement: (element: Element) => void;
  updateElement: (id: string, updates: Partial<Element>) => void;
  removeElement: (id: string) => void;
  selectElements: (ids: string[]) => void;
  toggleSelection: (id: string) => void;
  createGroup: () => void;
  ungroup: (groupId: string) => void;
  setGridSize: (size: number) => void;
  setSnapToGrid: (snap: boolean) => void;
  setShowGrid: (show: boolean) => void;
  clearAll: () => void;
}

export const useStore = create<State>()(
  persist(
    (set) => ({
      elements: [],
      selectedIds: [],
      groups: [],
      tool: 'select',
      gridSize: 20,
      snapToGrid: true,
      showGrid: true,

      setTool: (tool) => set({ tool, selectedIds: [] }),
      addElement: (element) => set((state) => ({ 
        elements: [...state.elements, element],
        selectedIds: [element.id] 
      })),
      updateElement: (id, updates) => set((state) => {
        const element = state.elements.find(el => el.id === id);
        if (!element) return state;

        // If part of a group, we might need to handle movement differently
        // But for now, let's just update the target element
        return {
          elements: state.elements.map((el) => (el.id === id ? { ...el, ...updates } : el)) as Element[]
        };
      }),
      removeElement: (id) => set((state) => ({
        elements: state.elements.filter((el) => el.id !== id),
        selectedIds: state.selectedIds.filter(sid => sid !== id),
        groups: state.groups.map(g => ({
          ...g,
          elementIds: g.elementIds.filter(eid => eid !== id)
        })).filter(g => g.elementIds.length > 1)
      })),
      selectElements: (ids) => set({ selectedIds: ids }),
      toggleSelection: (id) => set((state) => ({
        selectedIds: state.selectedIds.includes(id)
          ? state.selectedIds.filter(sid => sid !== id)
          : [...state.selectedIds, id]
      })),
      createGroup: () => set((state) => {
        if (state.selectedIds.length < 2) return state;
        const newGroup = {
          id: generateId(),
          elementIds: [...state.selectedIds]
        };
        return {
          groups: [...state.groups, newGroup]
        };
      }),
      ungroup: (groupId) => set((state) => ({
        groups: state.groups.filter(g => g.id !== groupId)
      })),
      setGridSize: (gridSize) => set({ gridSize }),
      setSnapToGrid: (snapToGrid) => set({ snapToGrid }),
      setShowGrid: (showGrid) => set({ showGrid }),
      clearAll: () => set({ elements: [], selectedIds: [], groups: [] }),
    }),
    {
      name: 'cctv-planner-storage',
    }
  )
);
