import React, { useEffect, useState } from 'react';
import { subscribeToStaffBoard } from '../../services/visitService';
import { getAllStaff } from '../../services/staffService';
import QueueView from './QueueView';
import StaffAvailability from './StaffAvailability';

export default function StaffDashboard({ staffUser }) {
  const [queue, setQueue] = useState([]);
  const [consult, setConsult] = useState(null);
  const [staff, setStaff] = useState([]);
  const [boardTick, setBoardTick] = useState(0);

  useEffect(() => {
    if (!staffUser?.id) return undefined;
    const unsubscribe = subscribeToStaffBoard(staffUser.id, ({ waiting, consult: current }) => {
      setQueue(waiting || []);
      setConsult(current || null);
    });
    return unsubscribe;
  }, [staffUser?.id, boardTick]);

  useEffect(() => {
    getAllStaff()
      .then(setStaff)
      .catch((err) => {
        console.error(err);
        setStaff([]);
      });
  }, [boardTick, consult?.status]);

  const critical = queue.filter((q) => q.triage?.urgency === 'critical').length;
  const avgWait =
    queue.length === 0
      ? 0
      : Math.round(
          queue.reduce((sum, q) => sum + (q.triage?.waitTime || 0), 0) / queue.length
        );
  const available = staff.filter((s) => s.status === 'available').length;

  return (
    <div className="staff-layout">
      <div className="stats-row">
        <div className="stat-card">
          <div className="stat-kicker">Throughput</div>
          <div className="stat-value">{queue.length}</div>
          <div className="stat-label">In queue</div>
        </div>
        <div className="stat-card danger">
          <div className="stat-kicker">Priority</div>
          <div className="stat-value">{critical}</div>
          <div className="stat-label">Critical</div>
        </div>
        <div className="stat-card">
          <div className="stat-kicker">Capacity</div>
          <div className="stat-value">{available}</div>
          <div className="stat-label">Staff free</div>
        </div>
        <div className="stat-card">
          <div className="stat-kicker">Timing</div>
          <div className="stat-value">{avgWait}</div>
          <div className="stat-label">Avg wait (min)</div>
        </div>
      </div>

      <div className="dashboard-grid">
        <QueueView
          queue={queue}
          consult={consult}
          staffUser={staffUser}
          onChanged={() => setBoardTick((n) => n + 1)}
        />
        <StaffAvailability staff={staff} />
      </div>
    </div>
  );
}
