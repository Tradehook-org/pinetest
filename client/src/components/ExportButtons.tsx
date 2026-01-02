import { Button } from '@/components/ui/button';
import { Download, FileText, FileSpreadsheet } from 'lucide-react';
import { toast } from 'sonner';

interface ExportButtonsProps {
  metrics: any;
  trades: any[];
  symbol: string;
  startDate: string;
  endDate: string;
}

export default function ExportButtons({ metrics, trades, symbol, startDate, endDate }: ExportButtonsProps) {
  const exportToCSV = () => {
    try {
      // Create CSV content for trades
      const headers = ['#', 'Entry Time', 'Exit Time', 'Direction', 'Entry Price', 'Exit Price', 'Quantity', 'P&L', 'P&L %', 'Commission', 'Slippage'];
      const rows = trades.map((trade, index) => [
        index + 1,
        new Date(trade.entryTime).toLocaleString(),
        trade.exitTime ? new Date(trade.exitTime).toLocaleString() : 'Open',
        trade.direction || trade.side || 'N/A',
        trade.entryPrice?.toFixed(2) || '0',
        trade.exitPrice?.toFixed(2) || '0',
        trade.quantity || 1,
        trade.pnl?.toFixed(2) || '0',
        trade.pnlPercent?.toFixed(2) || '0',
        trade.commission?.toFixed(2) || '0',
        trade.slippage?.toFixed(2) || '0',
      ]);

      // Add summary section
      const summary = [
        [],
        ['=== BACKTEST SUMMARY ==='],
        ['Symbol', symbol],
        ['Period', `${startDate} to ${endDate}`],
        [],
        ['=== PERFORMANCE METRICS ==='],
        ['Total P&L', `$${metrics.totalPnl?.toFixed(2) || 0}`],
        ['ROI', `${metrics.roi?.toFixed(2) || 0}%`],
        ['Win Rate', `${metrics.winRate?.toFixed(2) || 0}%`],
        ['Profit Factor', metrics.profitFactor === Infinity ? 'Infinity' : metrics.profitFactor?.toFixed(2) || 0],
        ['Total Trades', metrics.totalTrades || 0],
        ['Winning Trades', metrics.winningTrades || 0],
        ['Losing Trades', metrics.losingTrades || 0],
        [],
        ['=== RISK METRICS ==='],
        ['Max Drawdown', `$${metrics.maxDrawdown?.toFixed(2) || 0}`],
        ['Max Drawdown %', `${metrics.maxDrawdownPercent?.toFixed(2) || 0}%`],
        ['Sharpe Ratio', metrics.sharpeRatio?.toFixed(2) || 0],
        ['Sortino Ratio', metrics.sortinoRatio?.toFixed(2) || 0],
        [],
        ['=== TRADE DETAILS ==='],
      ];

      const csvContent = [
        ...summary.map(row => row.join(',')),
        headers.join(','),
        ...rows.map(row => row.join(','))
      ].join('\n');

      // Download file
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const link = document.createElement('a');
      link.href = URL.createObjectURL(blob);
      link.download = `backtest_${symbol}_${startDate}_${endDate}.csv`;
      link.click();
      URL.revokeObjectURL(link.href);

      toast.success('CSV exported successfully!');
    } catch (error) {
      toast.error('Failed to export CSV');
      console.error(error);
    }
  };

  const exportToPDF = () => {
    try {
      // Create a printable HTML document
      const printContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Backtest Report - ${symbol}</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 40px; color: #333; }
            h1 { color: #0d9488; border-bottom: 2px solid #0d9488; padding-bottom: 10px; }
            h2 { color: #374151; margin-top: 30px; }
            .header { margin-bottom: 30px; }
            .meta { color: #6b7280; font-size: 14px; }
            .metrics-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin: 20px 0; }
            .metric-card { background: #f3f4f6; padding: 15px; border-radius: 8px; text-align: center; }
            .metric-value { font-size: 24px; font-weight: bold; color: #111827; }
            .metric-label { font-size: 12px; color: #6b7280; margin-top: 5px; }
            .positive { color: #10b981; }
            .negative { color: #ef4444; }
            table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 12px; }
            th, td { border: 1px solid #e5e7eb; padding: 8px; text-align: left; }
            th { background: #f9fafb; font-weight: 600; }
            tr:nth-child(even) { background: #f9fafb; }
            .footer { margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #9ca3af; }
            @media print { body { padding: 20px; } }
          </style>
        </head>
        <body>
          <div class="header">
            <h1>Pine Script Backtest Report</h1>
            <p class="meta">Symbol: <strong>${symbol}</strong> | Period: ${startDate} to ${endDate}</p>
            <p class="meta">Generated: ${new Date().toLocaleString()}</p>
          </div>

          <h2>Performance Summary</h2>
          <div class="metrics-grid">
            <div class="metric-card">
              <div class="metric-value ${metrics.totalPnl >= 0 ? 'positive' : 'negative'}">$${metrics.totalPnl?.toFixed(2) || 0}</div>
              <div class="metric-label">Total P&L</div>
            </div>
            <div class="metric-card">
              <div class="metric-value ${metrics.roi >= 0 ? 'positive' : 'negative'}">${metrics.roi?.toFixed(2) || 0}%</div>
              <div class="metric-label">Return on Investment</div>
            </div>
            <div class="metric-card">
              <div class="metric-value">${metrics.winRate?.toFixed(1) || 0}%</div>
              <div class="metric-label">Win Rate</div>
            </div>
            <div class="metric-card">
              <div class="metric-value">${metrics.profitFactor === Infinity ? '∞' : metrics.profitFactor?.toFixed(2) || 0}</div>
              <div class="metric-label">Profit Factor</div>
            </div>
            <div class="metric-card">
              <div class="metric-value negative">-${metrics.maxDrawdownPercent?.toFixed(2) || 0}%</div>
              <div class="metric-label">Max Drawdown</div>
            </div>
            <div class="metric-card">
              <div class="metric-value">${metrics.sharpeRatio?.toFixed(2) || 0}</div>
              <div class="metric-label">Sharpe Ratio</div>
            </div>
          </div>

          <h2>Trade Statistics</h2>
          <div class="metrics-grid">
            <div class="metric-card">
              <div class="metric-value">${metrics.totalTrades || 0}</div>
              <div class="metric-label">Total Trades</div>
            </div>
            <div class="metric-card">
              <div class="metric-value positive">${metrics.winningTrades || 0}</div>
              <div class="metric-label">Winning Trades</div>
            </div>
            <div class="metric-card">
              <div class="metric-value negative">${metrics.losingTrades || 0}</div>
              <div class="metric-label">Losing Trades</div>
            </div>
          </div>

          <h2>Trade History (First 50 Trades)</h2>
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Entry Time</th>
                <th>Exit Time</th>
                <th>Direction</th>
                <th>Entry</th>
                <th>Exit</th>
                <th>P&L</th>
              </tr>
            </thead>
            <tbody>
              ${trades.slice(0, 50).map((trade, i) => `
                <tr>
                  <td>${i + 1}</td>
                  <td>${new Date(trade.entryTime).toLocaleDateString()}</td>
                  <td>${trade.exitTime ? new Date(trade.exitTime).toLocaleDateString() : 'Open'}</td>
                  <td>${(trade.direction || trade.side || 'N/A').toUpperCase()}</td>
                  <td>$${trade.entryPrice?.toFixed(2) || 0}</td>
                  <td>$${trade.exitPrice?.toFixed(2) || 0}</td>
                  <td class="${trade.pnl >= 0 ? 'positive' : 'negative'}">$${trade.pnl?.toFixed(2) || 0}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
          ${trades.length > 50 ? `<p class="meta">Showing 50 of ${trades.length} trades. Export to CSV for complete data.</p>` : ''}

          <div class="footer">
            <p>Generated by Pine Script Backtester | <a href="https://pinemart.manus.space">PineMart</a> | <a href="https://tradehook.org">TradeHook</a></p>
          </div>
        </body>
        </html>
      `;

      // Open print dialog
      const printWindow = window.open('', '_blank');
      if (printWindow) {
        printWindow.document.write(printContent);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
          printWindow.print();
        }, 250);
        toast.success('PDF export ready - use Print to PDF');
      } else {
        toast.error('Please allow popups to export PDF');
      }
    } catch (error) {
      toast.error('Failed to export PDF');
      console.error(error);
    }
  };

  return (
    <div className="flex gap-2">
      <Button variant="outline" size="sm" onClick={exportToCSV}>
        <FileSpreadsheet className="w-4 h-4 mr-2" />
        Export CSV
      </Button>
      <Button variant="outline" size="sm" onClick={exportToPDF}>
        <FileText className="w-4 h-4 mr-2" />
        Export PDF
      </Button>
    </div>
  );
}
