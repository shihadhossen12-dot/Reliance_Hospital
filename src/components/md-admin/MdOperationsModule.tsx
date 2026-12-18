import React, { useEffect, useState } from 'react';
import { Boxes, Cpu, FlaskConical, Pill, Plus } from 'lucide-react';
import { formatCurrencyBDT, mdFetch } from '../../lib/md-client.ts';
import { ErrorState, LoadingState, ModalDialog, SectionCard, StatusBadge } from './MdSharedUI.tsx';

type OpsTab = 'pharmacy' | 'lab' | 'inventory' | 'equipment';

export const MdOperationsModule: React.FC = () => {
  const [tab, setTab] = useState<OpsTab>('pharmacy');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [showAdd, setShowAdd] = useState(false);
  const [medForm, setMedForm] = useState({ name: '', genericName: '', category: 'Antibiotic', manufacturer: '', stockQty: '100', reorderLevel: '25', unitPrice: '10', expiryDate: '2028-01-01', batchNo: 'B-101' });
  const [labForm, setLabForm] = useState({ patientName: '', patientPhone: '', doctorName: '', testName: '', category: 'Pathology', fee: '800' });
  const [invForm, setInvForm] = useState({ itemName: '', category: 'Consumables', quantity: '100', minStockLevel: '25', unit: 'pcs', unitCost: '50', supplier: '' });
  const [eqForm, setEqForm] = useState({ name: '', departmentName: 'ICU', modelSerial: '', status: 'operational', notes: '' });

  const load = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await mdFetch('/api/md/operations/all');
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to load operations');
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Operations error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let url = '/api/md/operations/pharmacy';
    let body: any = medForm;
    if (tab === 'lab') {
      url = '/api/md/operations/lab';
      body = labForm;
    } else if (tab === 'inventory') {
      url = '/api/md/operations/inventory';
      body = invForm;
    } else if (tab === 'equipment') {
      url = '/api/md/operations/equipment';
      body = eqForm;
    }
    const res = await mdFetch(url, { method: 'POST', body: JSON.stringify(body) });
    if (res.ok) {
      setShowAdd(false);
      load();
    }
  };

  const handleUpdateLabStatus = async (id: number, status: string) => {
    const res = await mdFetch(`/api/md/operations/lab/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status, resultSummary: status === 'completed' ? 'Verified by Pathologist' : undefined }),
    });
    if (res.ok) load();
  };

  const handleRestockMed = async (id: number, current: number) => {
    const res = await mdFetch(`/api/md/operations/pharmacy/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ stockQty: current + 50 }),
    });
    if (res.ok) load();
  };

  const handleEquipmentStatus = async (id: number, status: string) => {
    const res = await mdFetch(`/api/md/operations/equipment/${id}`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    if (res.ok) load();
  };

  if (loading) return <LoadingState label="Loading Hospital Operations..." />;
  if (error || !data) return <ErrorState message={error || 'Unable to load operations'} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-3">
        <div className="flex flex-wrap gap-1.5">
          {[
            { k: 'pharmacy' as OpsTab, l: `Pharmacy (${data.medicines?.length || 0})`, icon: Pill },
            { k: 'lab' as OpsTab, l: `Laboratory (${data.tests?.length || 0})`, icon: FlaskConical },
            { k: 'inventory' as OpsTab, l: `Inventory (${data.inventory?.length || 0})`, icon: Boxes },
            { k: 'equipment' as OpsTab, l: `Medical Equipment (${data.equipment?.length || 0})`, icon: Cpu },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.k}
                type="button"
                onClick={() => setTab(t.k)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer ${
                  tab === t.k ? 'bg-[#0B2545] text-white' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.l}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 text-white text-xs font-semibold hover:bg-teal-700 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Add {tab} record
        </button>
      </div>

      {tab === 'pharmacy' && (
        <SectionCard title="Pharmacy Management" subtitle="Medicine stock levels, reorder alerts & batch expiry tracking">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2.5">Code / Medicine</th>
                  <th className="pb-2.5">Generic & Manufacturer</th>
                  <th className="pb-2.5">Stock Qty</th>
                  <th className="pb-2.5">Unit Price</th>
                  <th className="pb-2.5">Expiry</th>
                  <th className="pb-2.5 text-right">Quick Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.medicines.map((m: any) => {
                  const low = m.stockQty <= m.reorderLevel;
                  return (
                    <tr key={m.id} className="hover:bg-slate-50">
                      <td className="py-2.5">
                        <div className="font-semibold text-[#0B2545]">{m.name}</div>
                        <div className="text-[11px] font-mono-tabular text-slate-500">{m.medicineCode} · Batch {m.batchNo}</div>
                      </td>
                      <td className="py-2.5 text-xs">
                        <div>{m.genericName}</div>
                        <div className="text-slate-500">{m.manufacturer}</div>
                      </td>
                      <td className="py-2.5">
                        <span className={`font-mono-tabular font-bold text-xs ${low ? 'text-rose-600' : 'text-emerald-700'}`}>
                          {m.stockQty} units
                        </span>
                        {low && <span className="ml-1.5 text-[10px] bg-rose-50 text-rose-700 px-1.5 py-0.5 rounded font-semibold">Low Stock</span>}
                      </td>
                      <td className="py-2.5 font-mono-tabular text-xs">{formatCurrencyBDT(m.unitPrice)}</td>
                      <td className="py-2.5 font-mono-tabular text-xs">{m.expiryDate}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => handleRestockMed(m.id, m.stockQty)}
                          className="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-700 text-xs font-semibold hover:bg-teal-100 cursor-pointer"
                        >
                          +50 Restock
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {tab === 'lab' && (
        <SectionCard title="Laboratory & Pathology Management" subtitle="Diagnostic test orders, workflow tracking & fee monitoring">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2.5">Test Code</th>
                  <th className="pb-2.5">Patient</th>
                  <th className="pb-2.5">Test Name</th>
                  <th className="pb-2.5">Doctor</th>
                  <th className="pb-2.5">Fee</th>
                  <th className="pb-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.tests.map((t: any) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="py-2.5 font-mono-tabular text-xs font-bold text-[#0B2545]">{t.testCode}</td>
                    <td className="py-2.5">
                      <div className="font-semibold">{t.patientName}</div>
                      <div className="text-[11px] font-mono-tabular text-slate-500">{t.patientPhone}</div>
                    </td>
                    <td className="py-2.5 text-xs">
                      <div className="font-medium text-slate-900">{t.testName}</div>
                      <div className="text-slate-500">{t.category}</div>
                    </td>
                    <td className="py-2.5 text-xs">{t.doctorName}</td>
                    <td className="py-2.5 font-mono-tabular text-xs font-semibold text-teal-700">{formatCurrencyBDT(t.fee)}</td>
                    <td className="py-2.5">
                      <select
                        value={t.status}
                        onChange={(e) => handleUpdateLabStatus(t.id, e.target.value)}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs bg-white"
                      >
                        <option value="pending">pending</option>
                        <option value="sample_collected">sample_collected</option>
                        <option value="processing">processing</option>
                        <option value="completed">completed</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {tab === 'inventory' && (
        <SectionCard title="Inventory & Stock Management" subtitle="Medical consumables, PPE, surgical supplies & vendor tracking">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2.5">Item</th>
                  <th className="pb-2.5">Category</th>
                  <th className="pb-2.5">Quantity</th>
                  <th className="pb-2.5">Unit Cost</th>
                  <th className="pb-2.5">Supplier</th>
                  <th className="pb-2.5">Last Restocked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.inventory.map((i: any) => (
                  <tr key={i.id} className="hover:bg-slate-50">
                    <td className="py-2.5">
                      <div className="font-semibold text-[#0B2545]">{i.itemName}</div>
                      <div className="text-[11px] font-mono-tabular text-slate-500">{i.itemCode}</div>
                    </td>
                    <td className="py-2.5 text-xs">{i.category}</td>
                    <td className="py-2.5 font-mono-tabular text-xs font-bold">
                      <span className={i.quantity <= i.minStockLevel ? 'text-rose-600' : 'text-emerald-700'}>
                        {i.quantity} {i.unit}
                      </span>
                    </td>
                    <td className="py-2.5 font-mono-tabular text-xs">{formatCurrencyBDT(i.unitCost)}</td>
                    <td className="py-2.5 text-xs text-slate-600">{i.supplier}</td>
                    <td className="py-2.5 font-mono-tabular text-xs">{i.lastRestockedDate}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {tab === 'equipment' && (
        <SectionCard title="Medical Equipment Management" subtitle="Biomedical assets, warranty & preventive maintenance status">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-500 border-b border-slate-200">
                  <th className="pb-2.5">Asset</th>
                  <th className="pb-2.5">Department</th>
                  <th className="pb-2.5">Model / Serial</th>
                  <th className="pb-2.5">Next Maintenance</th>
                  <th className="pb-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.equipment.map((eq: any) => (
                  <tr key={eq.id} className="hover:bg-slate-50">
                    <td className="py-2.5">
                      <div className="font-semibold text-[#0B2545]">{eq.name}</div>
                      <div className="text-[11px] font-mono-tabular text-slate-500">{eq.assetCode}</div>
                    </td>
                    <td className="py-2.5 text-xs">{eq.departmentName}</td>
                    <td className="py-2.5 font-mono-tabular text-xs">{eq.modelSerial}</td>
                    <td className="py-2.5 font-mono-tabular text-xs">{eq.nextMaintenanceDate || '-'}</td>
                    <td className="py-2.5">
                      <select
                        value={eq.status}
                        onChange={(e) => handleEquipmentStatus(eq.id, e.target.value)}
                        className="rounded-lg border border-slate-200 px-2 py-1 text-xs bg-white"
                      >
                        <option value="operational">operational</option>
                        <option value="maintenance">maintenance</option>
                        <option value="out_of_order">out_of_order</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      <ModalDialog open={showAdd} title={`Add New ${tab.toUpperCase()} Record`} onClose={() => setShowAdd(false)}>
        <form onSubmit={handleSubmit} className="space-y-3">
          {tab === 'pharmacy' && (
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Medicine Name" value={medForm.name} onChange={(e) => setMedForm({ ...medForm, name: e.target.value })} className="col-span-2 rounded-lg border px-3 py-2 text-sm" />
              <input required placeholder="Generic Name" value={medForm.genericName} onChange={(e) => setMedForm({ ...medForm, genericName: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
              <input required placeholder="Manufacturer" value={medForm.manufacturer} onChange={(e) => setMedForm({ ...medForm, manufacturer: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
              <input type="number" required placeholder="Stock Qty" value={medForm.stockQty} onChange={(e) => setMedForm({ ...medForm, stockQty: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
              <input type="number" required placeholder="Unit Price" value={medForm.unitPrice} onChange={(e) => setMedForm({ ...medForm, unitPrice: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
            </div>
          )}
          {tab === 'lab' && (
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Patient Name" value={labForm.patientName} onChange={(e) => setLabForm({ ...labForm, patientName: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
              <input required placeholder="Phone" value={labForm.patientPhone} onChange={(e) => setLabForm({ ...labForm, patientPhone: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
              <input required placeholder="Test Name" value={labForm.testName} onChange={(e) => setLabForm({ ...labForm, testName: e.target.value })} className="col-span-2 rounded-lg border px-3 py-2 text-sm" />
              <input required placeholder="Referring Doctor" value={labForm.doctorName} onChange={(e) => setLabForm({ ...labForm, doctorName: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
              <input type="number" required placeholder="Fee (BDT)" value={labForm.fee} onChange={(e) => setLabForm({ ...labForm, fee: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
            </div>
          )}
          {tab === 'inventory' && (
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Item Name" value={invForm.itemName} onChange={(e) => setInvForm({ ...invForm, itemName: e.target.value })} className="col-span-2 rounded-lg border px-3 py-2 text-sm" />
              <input type="number" required placeholder="Quantity" value={invForm.quantity} onChange={(e) => setInvForm({ ...invForm, quantity: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
              <input type="number" required placeholder="Unit Cost" value={invForm.unitCost} onChange={(e) => setInvForm({ ...invForm, unitCost: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
              <input required placeholder="Supplier" value={invForm.supplier} onChange={(e) => setInvForm({ ...invForm, supplier: e.target.value })} className="col-span-2 rounded-lg border px-3 py-2 text-sm" />
            </div>
          )}
          {tab === 'equipment' && (
            <div className="grid grid-cols-2 gap-3">
              <input required placeholder="Equipment Name" value={eqForm.name} onChange={(e) => setEqForm({ ...eqForm, name: e.target.value })} className="col-span-2 rounded-lg border px-3 py-2 text-sm" />
              <input required placeholder="Department" value={eqForm.departmentName} onChange={(e) => setEqForm({ ...eqForm, departmentName: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
              <input required placeholder="Model / Serial" value={eqForm.modelSerial} onChange={(e) => setEqForm({ ...eqForm, modelSerial: e.target.value })} className="rounded-lg border px-3 py-2 text-sm" />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-3">
            <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2 rounded-lg border text-xs font-semibold">Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-[#0B2545] text-white text-xs font-semibold">Save Record</button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
};
