import React, { useState } from 'react';
import { utils, writeFile } from 'xlsx';
import { saveAs } from 'file-saver';
import { Line } from 'react-chartjs-2';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
} from 'chart.js';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

const valves = {
  'Fisher 24000SVF': {
    cvTable: [0.0001, 0.0005, 0.0011, 0.003, 0.007, 0.012, 0.017, 0.025, 0.031, 0.041, 0.05]
  },
  'SAMSON 3240': {
    cvTable: [0.001, 0.004, 0.012, 0.018, 0.027, 0.034, 0.046, 0.058, 0.065, 0.075, 0.088]
  },
  'Masoneilan 21000': {
    cvTable: [0.002, 0.008, 0.015, 0.025, 0.04, 0.06, 0.08, 0.1, 0.12, 0.135, 0.15]
  }
};

const fluids = [
  { name: 'DMDS', density: 1070, temperature: 35, pressure: 9.78, deltaP: 3.78, molWeight: 94.2, isGas: false },
  { name: 'Metano', density: 0.668, temperature: 25, pressure: 5.5, deltaP: 1.2, molWeight: 16.04, isGas: true, z: 0.98, k: 1.3 },
  { name: 'Etano', density: 1.27, temperature: 55, pressure: 6.7, deltaP: 1.12, molWeight: 30.07, isGas: true, z: 0.957, k: 1.202 },
  { name: 'Agua', density: 997, temperature: 25, pressure: 2, deltaP: 0.8, molWeight: 18.015, isGas: false }
];

export default function App() {
  const [selectedValve, setSelectedValve] = useState('Fisher 24000SVF');
  const [selectedFluidName, setSelectedFluidName] = useState('DMDS');

  const fluid = fluids.find(f => f.name === selectedFluidName) || fluids[0];
  const cvTable = valves[selectedValve].cvTable;

  const [p1, setP1] = useState(fluid.pressure);
  const [dp, setDP] = useState(fluid.deltaP);
  const [t, setT] = useState(fluid.temperature);
  const [rho, setRho] = useState(fluid.density);
  const [cv, setCv] = useState(cvTable[2]);
  const [z, setZ] = useState(fluid.z || 1);
  const [k, setK] = useState(fluid.k || 1.2);

  const gpmToKgH = (gpm: number) => gpm * 227.1;

  const calculateFlowISA = (cv: number, dp: number, rho: number) => gpmToKgH(cv * Math.sqrt(dp / rho));

  const calculateGasFlow = (cv: number, p1: number, dp: number, t: number, mw: number, z: number, k: number) => {
    const R = 8314;
    const absT = t + 273.15;
    const gamma = k;
    const gc = 1;
    const Y = Math.sqrt((gamma * Math.pow(2 / (gamma + 1), (gamma + 1) / (gamma - 1))));
    const isChoked = dp > 0.5 * p1;
    const pressure = isChoked ? p1 * 0.5 : p1 - dp;
    const factor = isChoked ? Y : Math.sqrt(2 * gamma / (gamma - 1) * (Math.pow(p1 / pressure, (gamma - 1) / gamma) - 1));
    const q = 963 * cv * pressure * factor * Math.sqrt((mw) / (z * absT));
    return q;
  };

  const percentArray = [5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100];

  const flowArray = cvTable.map(cvVal =>
    fluid.isGas ? calculateGasFlow(cvVal, p1, dp, t, fluid.molWeight, z, k) : calculateFlowISA(cvVal, dp, rho)
  );

  const exportToExcel = () => {
    const data = cvTable.map((cvVal, idx) => ({
      Apertura: `${percentArray[idx]}%`,
      Cv: cvVal,
      Flujo_kg_h: (fluid.isGas
        ? calculateGasFlow(cvVal, p1, dp, t, fluid.molWeight, z, k)
        : calculateFlowISA(cvVal, dp, rho)).toFixed(3)
    }));
    const ws = utils.json_to_sheet(data);
    const wb = utils.book_new();
    utils.book_append_sheet(wb, ws, 'Resultados');
    writeFile(wb, 'ResultadosFlujo.xlsx');
  };

  const currentFlow = fluid.isGas 
    ? calculateGasFlow(cv, p1, dp, t, fluid.molWeight, z, k) 
    : calculateFlowISA(cv, dp, rho);

  const cvChartData = {
    labels: percentArray,
    datasets: [{
      label: 'Cv vs Apertura',
      data: cvTable,
      borderColor: 'rgb(59, 130, 246)',
      backgroundColor: 'rgba(59, 130, 246, 0.1)',
      fill: false,
      tension: 0.1
    }]
  };

  const flowChartData = {
    labels: percentArray,
    datasets: [{
      label: 'Q (kg/h) vs Apertura',
      data: flowArray,
      borderColor: 'rgb(34, 197, 94)',
      backgroundColor: 'rgba(34, 197, 94, 0.1)',
      fill: false,
      tension: 0.1
    }]
  };

  const chartOptions = {
    responsive: true,
    plugins: {
      legend: {
        position: 'top' as const,
      },
      title: {
        display: false,
      },
    },
    scales: {
      x: {
        title: {
          display: true,
          text: '% Apertura'
        }
      },
      y: {
        title: {
          display: true,
          text: 'Valor'
        }
      }
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-6xl mx-auto">
        <div className="bg-white rounded-3xl shadow-xl p-8">
          <h1 className="text-4xl font-bold text-gray-800 mb-2">Calculadora de Flujo</h1>
          <p className="text-gray-600 mb-8">Versión 6 - Análisis completo de válvulas de control</p>

          {/* Panel de entradas */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">Válvula</label>
              <select 
                value={selectedValve} 
                onChange={e => {
                  setSelectedValve(e.target.value);
                  setCv(valves[e.target.value].cvTable[2]);
                }} 
                className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                {Object.keys(valves).map((v, i) => (
                  <option key={i} value={v}>{v}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">Fluido</label>
              <select 
                value={selectedFluidName} 
                onChange={e => {
                  setSelectedFluidName(e.target.value);
                  const newFluid = fluids.find(f => f.name === e.target.value);
                  if (newFluid) {
                    setP1(newFluid.pressure);
                    setDP(newFluid.deltaP);
                    setT(newFluid.temperature);
                    setRho(newFluid.density);
                    setZ(newFluid.z || 1);
                    setK(newFluid.k || 1.2);
                  }
                }} 
                className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                {fluids.map((f, i) => (
                  <option key={i} value={f.name}>{f.name}</option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">Cv Actual</label>
              <select 
                value={cv} 
                onChange={e => setCv(parseFloat(e.target.value))} 
                className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all"
              >
                {cvTable.map((cvVal, idx) => (
                  <option key={idx} value={cvVal}>
                    {percentArray[idx]}% - Cv: {cvVal}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">Presión de entrada (kg/cm²)</label>
              <input 
                type="number" 
                value={p1} 
                onChange={e => setP1(parseFloat(e.target.value))} 
                className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">Caída de presión (kg/cm²)</label>
              <input 
                type="number" 
                value={dp} 
                onChange={e => setDP(parseFloat(e.target.value))} 
                className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">Temperatura (°C)</label>
              <input 
                type="number" 
                value={t} 
                onChange={e => setT(parseFloat(e.target.value))} 
                className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
              />
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-semibold text-gray-700">Densidad (kg/m³)</label>
              <input 
                type="number" 
                value={rho} 
                onChange={e => setRho(parseFloat(e.target.value))} 
                className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
              />
            </div>

            {fluid.isGas && (
              <>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700">k (relación de calores específicos)</label>
                  <input 
                    type="number" 
                    step="0.001"
                    value={k} 
                    onChange={e => setK(parseFloat(e.target.value))} 
                    className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-sm font-semibold text-gray-700">Factor Z</label>
                  <input 
                    type="number" 
                    step="0.001"
                    value={z} 
                    onChange={e => setZ(parseFloat(e.target.value))} 
                    className="w-full p-3 border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all" 
                  />
                </div>
              </>
            )}
          </div>

          {/* Resultados */}
          <div className="mb-8">
            <div className="bg-gradient-to-r from-green-50 to-emerald-50 border border-green-200 rounded-2xl p-6">
              <h2 className="text-2xl font-bold text-green-800 mb-4">Resultado para apertura actual</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-white rounded-xl p-4 shadow-sm">
                  <p className="text-sm text-gray-600">Cv Seleccionado</p>
                  <p className="text-2xl font-bold text-gray-800">{cv}</p>
                </div>
                <div className="bg-white rounded-xl p-4 shadow-sm">
                  <p className="text-sm text-gray-600">Flujo Másico</p>
                  <p className="text-2xl font-bold text-green-600">{currentFlow.toFixed(3)} kg/h</p>
                </div>
                <div className="bg-white rounded-xl p-4 shadow-sm">
                  <p className="text-sm text-gray-600">Tipo de Fluido</p>
                  <p className="text-lg font-semibold text-gray-700">{fluid.isGas ? 'Gas' : 'Líquido'}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Botón de exportación */}
          <div className="mb-8">
            <button 
              onClick={exportToExcel} 
              className="bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white font-bold py-3 px-6 rounded-xl shadow-lg transform hover:scale-105 transition-all duration-200"
            >
              📊 Exportar a Excel
            </button>
          </div>

          {/* Gráficas */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <div className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100">
              <h3 className="text-xl font-bold text-gray-800 mb-4">Cv vs % Apertura</h3>
              <div className="h-80">
                <Line data={cvChartData} options={chartOptions} />
              </div>
            </div>

            <div className="bg-white rounded-2xl p-6 shadow-lg border border-gray-100">
              <h3 className="text-xl font-bold text-gray-800 mb-4">Flujo másico vs % Apertura</h3>
              <div className="h-80">
                <Line data={flowChartData} options={chartOptions} />
              </div>
            </div>
          </div>

          {/* Información del fluido */}
          <div className="mt-8 bg-gray-50 rounded-2xl p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-4">Propiedades del Fluido Seleccionado</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
              <div>
                <span className="font-semibold text-gray-600">Nombre:</span>
                <p className="text-gray-800">{fluid.name}</p>
              </div>
              <div>
                <span className="font-semibold text-gray-600">Peso Molecular:</span>
                <p className="text-gray-800">{fluid.molWeight} g/mol</p>
              </div>
              <div>
                <span className="font-semibold text-gray-600">Densidad:</span>
                <p className="text-gray-800">{fluid.density} kg/m³</p>
              </div>
              <div>
                <span className="font-semibold text-gray-600">Tipo:</span>
                <p className="text-gray-800">{fluid.isGas ? 'Gas' : 'Líquido'}</p>
              </div>
              {fluid.isGas && (
                <>
                  <div>
                    <span className="font-semibold text-gray-600">Factor Z:</span>
                    <p className="text-gray-800">{fluid.z}</p>
                  </div>
                  <div>
                    <span className="font-semibold text-gray-600">k (γ):</span>
                    <p className="text-gray-800">{fluid.k}</p>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Tabla de datos */}
          <div className="mt-8 bg-white rounded-2xl shadow-lg overflow-hidden">
            <div className="bg-gradient-to-r from-gray-800 to-gray-900 px-6 py-4">
              <h3 className="text-xl font-bold text-white">Tabla de Resultados</h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">% Apertura</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Cv</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Flujo (kg/h)</th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {cvTable.map((cvVal, idx) => {
                    const flow = fluid.isGas 
                      ? calculateGasFlow(cvVal, p1, dp, t, fluid.molWeight, z, k)
                      : calculateFlowISA(cvVal, dp, rho);
                    return (
                      <tr key={idx} className={cv === cvVal ? 'bg-blue-50 border-l-4 border-blue-500' : 'hover:bg-gray-50'}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                          {percentArray[idx]}%
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {cvVal}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {flow.toFixed(3)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}