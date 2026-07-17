// app/page.tsx - Replace with this
'use client';

import React, { useState, useEffect, useRef } from 'react';
import * as d3 from 'd3';

interface Node {
  id: string;
  label: string;
  type: 'client' | 'proxy' | 'server';
  load?: number;
  x?: number;
  y?: number;
}

interface Packet {
  id: string;
  from: string;
  to: string;
  progress: number;
  color: string;
}

export default function InfrastructureMonitor() {
  const [nodes, setNodes] = useState<Node[]>([
    { id: 'client', label: 'Client', type: 'client', load: 0 },
    { id: 'proxy', label: 'Rust Proxy', type: 'proxy', load: 45 },
    { id: 'server1', label: 'Server 1', type: 'server', load: 65 },
    { id: 'server2', label: 'Server 2', type: 'server', load: 32 },
    { id: 'server3', label: 'Server 3', type: 'server', load: 78 },
  ]);

  const [packets, setPackets] = useState<Packet[]>([]);
  const [isSimulating, setIsSimulating] = useState(false);
  const [roundRobinIndex, setRoundRobinIndex] = useState(0);
  const svgRef = useRef<SVGSVGElement>(null);
  const animationRef = useRef<number>();

  // D3 Force Simulation for Network Topology
  useEffect(() => {
    const width = 800;
    const height = 500;

    const simulation = d3.forceSimulation(nodes as d3.SimulationNodeDatum[])
      .force('charge', d3.forceManyBody().strength(-800))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('link', d3.forceLink()
        .id((d: any) => d.id)
        .distance(180)
      )
      .force('collision', d3.forceCollide().radius(60));

    // Define fixed links
    const links = [
      { source: 'client', target: 'proxy' },
      { source: 'proxy', target: 'server1' },
      { source: 'proxy', target: 'server2' },
      { source: 'proxy', target: 'server3' },
    ];

    simulation.force('link').links(links as any);

    const svg = d3.select(svgRef.current);
    svg.selectAll("*").remove();

    // Background grid
    svg.append("defs")
      .append("pattern")
      .attr("id", "grid")
      .attr("width", 40)
      .attr("height", 40)
      .attr("patternUnits", "userSpaceOnUse")
      .append("path")
      .attr("d", "M 40 0 L 0 0 0 40")
      .attr("fill", "none")
      .attr("stroke", "#334155")
      .attr("stroke-width", 1);

    svg.append("rect")
      .attr("width", width)
      .attr("height", height)
      .attr("fill", "url(#grid)");

    const linkGroup = svg.append("g");
    const nodeGroup = svg.append("g");
    const labelGroup = svg.append("g");

    const ticked = () => {
      // Update links
      linkGroup.selectAll("line")
        .data(links)
        .join("line")
        .attr("x1", (d: any) => (d.source as any).x)
        .attr("y1", (d: any) => (d.source as any).y)
        .attr("x2", (d: any) => (d.target as any).x)
        .attr("y2", (d: any) => (d.target as any).y)
        .attr("stroke", "#64748b")
        .attr("stroke-width", 3)
        .attr("stroke-dasharray", "8 4");

      // Update nodes
      const nodeElements = nodeGroup.selectAll("circle")
        .data(nodes)
        .join("circle")
        .attr("cx", (d: any) => d.x)
        .attr("cy", (d: any) => d.y)
        .attr("r", (d: Node) => d.type === 'proxy' ? 38 : 32)
        .attr("fill", (d: Node) => {
          if (d.type === 'client') return '#22d3ee';
          if (d.type === 'proxy') return '#a855f7';
          return '#4ade80';
        })
        .attr("stroke", "#e2e8f0")
        .attr("stroke-width", 4)
        .attr("class", "cursor-pointer hover:brightness-110 transition-all");

      // Labels
      labelGroup.selectAll("text")
        .data(nodes)
        .join("text")
        .attr("x", (d: any) => d.x)
        .attr("y", (d: any) => (d.y || 0) + 55)
        .attr("text-anchor", "middle")
        .attr("fill", "#e2e8f0")
        .attr("font-size", "14px")
        .attr("font-weight", "600")
        .text((d: Node) => d.label);
    };

    simulation.on("tick", ticked);

    // Drag behavior
    const drag = d3.drag<SVGCircleElement, Node>()
      .on("start", (event, d) => {
        if (!event.active) simulation.alphaTarget(0.3).restart();
        d.fx = d.x;
        d.fy = d.y;
      })
      .on("drag", (event, d) => {
        d.fx = event.x;
        d.fy = event.y;
      })
      .on("end", (event, d) => {
        if (!event.active) simulation.alphaTarget(0);
        d.fx = null;
        d.fy = null;
      });

    nodeGroup.selectAll("circle").call(drag as any);

    return () => simulation.stop();
  }, [nodes]);

  // Packet animation system
  const sendPacket = () => {
    const servers = nodes.filter(n => n.type === 'server');
    const targetServer = servers[roundRobinIndex % servers.length];
    
    const newPacket: Packet = {
      id: `pkt-${Date.now()}`,
      from: 'client',
      to: targetServer.id,
      progress: 0,
      color: '#67e8f9'
    };

    setPackets(prev => [...prev, newPacket]);
    setRoundRobinIndex(prev => prev + 1);

    // Simulate load increase
    setNodes(prev => prev.map(node => {
      if (node.id === targetServer.id) {
        return { ...node, load: Math.min(98, (node.load || 0) + 12) };
      }
      if (node.id === 'proxy') {
        return { ...node, load: Math.min(85, (node.load || 0) + 5) };
      }
      return node;
    }));

    // Remove packet after animation
    setTimeout(() => {
      setPackets(prev => prev.filter(p => p.id !== newPacket.id));
    }, 2800);
  };

  // Auto simulation
  useEffect(() => {
    if (!isSimulating) return;

    const interval = setInterval(() => {
      sendPacket();
    }, 1200);

    return () => clearInterval(interval);
  }, [isSimulating, roundRobinIndex]);

  // Live packet animation using requestAnimationFrame
  useEffect(() => {
    const animatePackets = () => {
      setPackets(prev => {
        return prev.map(packet => {
          const newProgress = Math.min(100, packet.progress + 4.5);
          return { ...packet, progress: newProgress };
        }).filter(p => p.progress < 100);
      });
      animationRef.current = requestAnimationFrame(animatePackets);
    };

    animationRef.current = requestAnimationFrame(animatePackets);
    return () => cancelAnimationFrame(animationRef.current!);
  }, []);

  const activeServers = nodes.filter(n => n.type === 'server');

  return (
    <div className="min-h-screen bg-zinc-950 text-white font-mono">
      <div className="max-w-7xl mx-auto p-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-10 border-b border-zinc-800 pb-6">
          <div>
            <div className="flex items-center gap-4">
              <div className="w-5 h-5 bg-emerald-500 rounded-full animate-pulse"></div>
              <h1 className="text-4xl font-bold tracking-tighter">LIVE INFRA MONITOR</h1>
            </div>
            <p className="text-zinc-400 mt-1">Rust Proxy + Round-Robin Load Balancer • Real-time Visualization</p>
          </div>
          
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsSimulating(!isSimulating)}
              className={`px-6 py-2.5 rounded-xl font-medium flex items-center gap-2 transition-all ${
                isSimulating 
                  ? 'bg-red-500/20 text-red-400 hover:bg-red-500/30' 
                  : 'bg-emerald-500 hover:bg-emerald-600 text-black'
              }`}
            >
              {isSimulating ? '⏹️ STOP TRAFFIC' : '▶️ START LIVE TRAFFIC'}
            </button>
            
            <button 
              onClick={sendPacket}
              className="px-6 py-2.5 bg-white text-black rounded-xl font-medium flex items-center gap-2 hover:bg-zinc-200 transition-all"
            >
              PING PROXY
            </button>
          </div>
        </div>

        <div className="grid grid-cols-12 gap-8">
          {/* Network Topology Map */}
          <div className="col-span-8">
            <div className="bg-zinc-900 rounded-3xl p-8 border border-zinc-800">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-2xl font-semibold">Network Topology</h2>
                <div className="flex items-center gap-3 text-sm text-emerald-400">
                  <div className="w-2 h-2 bg-emerald-400 rounded-full animate-ping"></div>
                  LIVE
                </div>
              </div>

              <svg 
                ref={svgRef} 
                width="100%" 
                height="520" 
                className="bg-[#0a0a0a] rounded-2xl overflow-hidden"
              />

              {/* Legend */}
              <div className="flex gap-8 mt-6 text-sm">
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-cyan-400"></div>
                  <span>Client</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-purple-500"></div>
                  <span>Rust Proxy</span>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-emerald-400"></div>
                  <span>Backend Servers</span>
                </div>
                <div className="text-zinc-500">• Drag nodes to rearrange</div>
              </div>
            </div>
          </div>

          {/* Live Stats & Controls */}
          <div className="col-span-4 space-y-6">
            {/* Server Loads */}
            <div className="bg-zinc-900 rounded-3xl p-8 border border-zinc-800">
              <h3 className="text-lg mb-6 flex items-center gap-2">
                SERVER LOADS 
                <span className="text-xs px-2 py-0.5 bg-zinc-800 rounded">Round Robin</span>
              </h3>
              
              {activeServers.map((server, idx) => (
                <div key={server.id} className="mb-7 last:mb-0">
                  <div className="flex justify-between text-sm mb-2">
                    <span>{server.label}</span>
                    <span className="text-emerald-400 font-medium">{server.load}%</span>
                  </div>
                  <div className="h-2.5 bg-zinc-800 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
                      style={{ width: `${server.load}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Recent Packets */}
            <div className="bg-zinc-900 rounded-3xl p-8 border border-zinc-800 h-[380px] flex flex-col">
              <h3 className="text-lg mb-6">Live Packets Flow</h3>
              
              <div className="flex-1 overflow-auto space-y-3 pr-2">
                {packets.length === 0 && (
                  <div className="h-full flex items-center justify-center text-zinc-500 italic">
                    No packets in flight. Click PING PROXY
                  </div>
                )}
                
                {packets.map((packet, i) => {
                  const targetNode = nodes.find(n => n.id === packet.to);
                  return (
                    <div key={packet.id} className="flex items-center gap-3 bg-zinc-950/70 rounded-2xl p-4 border border-zinc-800">
                      <div className="text-cyan-400">↗</div>
                      <div className="flex-1">
                        <div className="text-sm">Packet #{packet.id.slice(-4)}</div>
                        <div className="text-xs text-zinc-500">client → {targetNode?.label}</div>
                      </div>
                      <div className="text-right text-xs text-emerald-400">
                        {Math.floor(packet.progress)}%
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Footer Info */}
        <div className="mt-16 text-center text-zinc-500 text-sm">
          Built as interactive portfolio demo • WebSocket-ready (replace simulation with real Rust backend) • 
          Visual proof of backend health • Round-robin routing clearly visible
        </div>
      </div>
    </div>
  );
          }
