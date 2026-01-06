import React, { useMemo } from 'react';
import { HistoryNode } from '../types';
import { GitCommit, RotateCcw, GitBranch, Circle } from 'lucide-react';

interface HistoryTreeProps {
  history: HistoryNode[];
  onSelect: (node: HistoryNode) => void;
  currentId: string | null;
  width?: string;
  className?: string;
}

interface TreeNode extends HistoryNode {
  children: TreeNode[];
}

const HistoryTree: React.FC<HistoryTreeProps> = ({ history, onSelect, currentId, width = '20rem', className }) => {
  
  // Transform flat history into a tree structure
  const roots = useMemo(() => {
    const nodeMap = new Map<string, TreeNode>();
    
    // 1. Create all nodes wrapper
    history.forEach(n => {
       nodeMap.set(n.id, { ...n, children: [] });
    });

    const rootNodes: TreeNode[] = [];

    // 2. Build tree hierarchy
    history.forEach(n => {
       const node = nodeMap.get(n.id)!;
       // If parent exists in map, add to it. Otherwise it's a root.
       if (n.parentId && nodeMap.has(n.parentId)) {
           nodeMap.get(n.parentId)!.children.push(node);
       } else {
           rootNodes.push(node);
       }
    });

    // 3. Sort by timestamp (Oldest first for chronological timeline flow top-down)
    const sortRec = (nodes: TreeNode[]) => {
        nodes.sort((a, b) => a.timestamp - b.timestamp);
        nodes.forEach(n => sortRec(n.children));
    };
    sortRec(rootNodes);

    return rootNodes;
  }, [history]);

  // Recursive Renderer
  const renderNode = (node: TreeNode) => {
      const isSelected = node.id === currentId;
      const hasChildren = node.children.length > 0;

      return (
          <div key={node.id} className="relative flex flex-col">
              
              {/* Node Card */}
              <div 
                  onClick={(e) => { e.stopPropagation(); onSelect(node); }}
                  className={`
                      relative flex items-start gap-2 p-2 rounded mb-1 cursor-pointer border transition-all duration-200 group
                      ${isSelected 
                        ? 'bg-neonGreen/10 border-neonGreen/40 shadow-[0_0_10px_rgba(57,255,20,0.1)]' 
                        : 'bg-white/5 border-white/5 hover:bg-white/10 hover:border-white/20'
                      }
                  `}
              >
                  {/* Icon */}
                  <div className={`mt-0.5 shrink-0 ${isSelected ? 'text-neonGreen' : 'text-gray-500'}`}>
                      {hasChildren ? <GitBranch size={14} /> : <Circle size={10} className={isSelected ? 'fill-current' : ''} />}
                  </div>
                  
                  {/* Text Content */}
                  <div className="flex-1 min-w-0">
                      <div className={`text-xs font-medium leading-tight mb-1 break-words ${isSelected ? 'text-white' : 'text-gray-300'}`}>
                          {node.prompt}
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-[10px] text-gray-600 font-mono">
                            {new Date(node.timestamp).toLocaleTimeString([], { hour: '2-digit', minute:'2-digit', second:'2-digit' })}
                        </span>
                        {isSelected && <RotateCcw size={10} className="text-neonGreen animate-pulse" />}
                      </div>
                  </div>
              </div>

              {/* Children (Indented with Tree Line) */}
              {hasChildren && (
                  <div className="flex">
                      {/* Vertical Tree Line */}
                      <div className="w-4 border-l border-white/10 ml-2.5 mr-1 mb-2 relative"></div>
                      
                      {/* Children Column */}
                      <div className="flex-1 flex flex-col">
                          {node.children.map(child => renderNode(child))}
                      </div>
                  </div>
              )}
          </div>
      );
  };

  return (
    <div 
        className={`bg-black/95 backdrop-blur-xl border-r border-white/10 z-30 flex flex-col ${className}`}
        style={{ width }}
    >
      <div className="p-4 border-b border-white/10 bg-white/5 shrink-0">
        <h2 className="text-xs font-bold text-neonGreen uppercase tracking-widest flex items-center gap-2">
            <GitCommit size={14} /> Timeline Graph
        </h2>
        <p className="text-[10px] text-gray-500 mt-1">
            Fork points are automatically created when you iterate from an older state.
        </p>
      </div>
      
      <div className="flex-1 overflow-y-auto p-3 custom-scrollbar">
          {roots.map(root => renderNode(root))}
      </div>
    </div>
  );
};

export default HistoryTree;