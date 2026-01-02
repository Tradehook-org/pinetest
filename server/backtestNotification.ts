import { notifyOwner } from "./_core/notification";

export interface BacktestPerformanceSummary {
  scheduleName: string;
  strategyName: string;
  symbol: string;
  startDate: string;
  endDate: string;
  initialCapital: number;
  finalEquity: number;
  totalPnL: number;
  roi: number;
  winRate: number;
  totalTrades: number;
  winningTrades: number;
  losingTrades: number;
  sharpeRatio?: number;
  maxDrawdown?: number;
  profitFactor?: number;
}

/**
 * Formats a performance summary into a readable notification content
 */
function formatPerformanceSummary(summary: BacktestPerformanceSummary): string {
  const pnlSign = summary.totalPnL >= 0 ? '+' : '';
  const roiSign = summary.roi >= 0 ? '+' : '';
  const pnlEmoji = summary.totalPnL >= 0 ? '📈' : '📉';
  
  let content = `${pnlEmoji} **Scheduled Backtest Completed**\n\n`;
  content += `**Schedule:** ${summary.scheduleName}\n`;
  content += `**Strategy:** ${summary.strategyName}\n`;
  content += `**Symbol:** ${summary.symbol}\n`;
  content += `**Period:** ${summary.startDate} to ${summary.endDate}\n\n`;
  
  content += `---\n\n`;
  content += `## Performance Summary\n\n`;
  
  content += `| Metric | Value |\n`;
  content += `|--------|-------|\n`;
  content += `| Initial Capital | $${summary.initialCapital.toLocaleString()} |\n`;
  content += `| Final Equity | $${summary.finalEquity.toLocaleString()} |\n`;
  content += `| Total P&L | ${pnlSign}$${summary.totalPnL.toLocaleString()} |\n`;
  content += `| ROI | ${roiSign}${summary.roi.toFixed(2)}% |\n`;
  content += `| Win Rate | ${summary.winRate.toFixed(1)}% |\n`;
  content += `| Total Trades | ${summary.totalTrades} |\n`;
  content += `| Winning Trades | ${summary.winningTrades} |\n`;
  content += `| Losing Trades | ${summary.losingTrades} |\n`;
  
  if (summary.sharpeRatio !== undefined) {
    content += `| Sharpe Ratio | ${summary.sharpeRatio.toFixed(2)} |\n`;
  }
  if (summary.maxDrawdown !== undefined) {
    content += `| Max Drawdown | ${summary.maxDrawdown.toFixed(2)}% |\n`;
  }
  if (summary.profitFactor !== undefined) {
    content += `| Profit Factor | ${summary.profitFactor.toFixed(2)} |\n`;
  }
  
  content += `\n---\n\n`;
  
  // Add performance assessment
  if (summary.roi > 10) {
    content += `✅ **Excellent performance!** The strategy achieved a strong positive return.\n`;
  } else if (summary.roi > 0) {
    content += `✅ **Positive performance.** The strategy generated a profit during this period.\n`;
  } else if (summary.roi > -5) {
    content += `⚠️ **Slight loss.** The strategy experienced a minor drawdown.\n`;
  } else {
    content += `🔴 **Significant loss.** Consider reviewing the strategy parameters.\n`;
  }
  
  return content;
}

/**
 * Sends a notification to the owner when a scheduled backtest completes
 */
export async function sendBacktestCompletionNotification(
  summary: BacktestPerformanceSummary
): Promise<boolean> {
  const pnlSign = summary.totalPnL >= 0 ? '+' : '';
  const title = `Backtest Complete: ${summary.scheduleName} (${pnlSign}$${summary.totalPnL.toFixed(2)})`;
  const content = formatPerformanceSummary(summary);
  
  try {
    const result = await notifyOwner({ title, content });
    if (result) {
      console.log(`[BacktestNotification] Notification sent for schedule: ${summary.scheduleName}`);
    } else {
      console.warn(`[BacktestNotification] Failed to send notification for schedule: ${summary.scheduleName}`);
    }
    return result;
  } catch (error) {
    console.error(`[BacktestNotification] Error sending notification:`, error);
    return false;
  }
}

/**
 * Sends a notification when a scheduled backtest fails
 */
export async function sendBacktestFailureNotification(
  scheduleName: string,
  strategyName: string,
  errorMessage: string
): Promise<boolean> {
  const title = `⚠️ Backtest Failed: ${scheduleName}`;
  const content = `**Scheduled Backtest Failed**\n\n` +
    `**Schedule:** ${scheduleName}\n` +
    `**Strategy:** ${strategyName}\n\n` +
    `**Error:** ${errorMessage}\n\n` +
    `Please check the schedule configuration and try again.`;
  
  try {
    return await notifyOwner({ title, content });
  } catch (error) {
    console.error(`[BacktestNotification] Error sending failure notification:`, error);
    return false;
  }
}
