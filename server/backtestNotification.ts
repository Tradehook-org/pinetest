import { notifyOwner, sendEmailNotification } from "./_core/notification";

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
 * @param summary - Performance summary of the backtest
 * @param email - Optional email address to send notification to
 */
export async function sendBacktestCompletionNotification(
  summary: BacktestPerformanceSummary,
  email?: string
): Promise<boolean> {
  const pnlSign = summary.totalPnL >= 0 ? '+' : '';
  const title = `Backtest Complete: ${summary.scheduleName} (${pnlSign}$${summary.totalPnL.toFixed(2)})`;
  const content = formatPerformanceSummary(summary);
  
  try {
    // Send email notification if email is provided
    if (email) {
      const htmlContent = formatPerformanceSummaryHtml(summary);
      await sendEmailNotification(email, title, htmlContent);
      console.log(`[BacktestNotification] Email sent to ${email} for schedule: ${summary.scheduleName}`);
    }
    
    // Also log to console/owner notification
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
 * Formats a performance summary into HTML for email
 */
function formatPerformanceSummaryHtml(summary: BacktestPerformanceSummary): string {
  const pnlSign = summary.totalPnL >= 0 ? '+' : '';
  const roiSign = summary.roi >= 0 ? '+' : '';
  const pnlColor = summary.totalPnL >= 0 ? '#22c55e' : '#ef4444';
  
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2 style="color: #1f2937;">Scheduled Backtest Completed</h2>
      <p><strong>Schedule:</strong> ${summary.scheduleName}</p>
      <p><strong>Strategy:</strong> ${summary.strategyName}</p>
      <p><strong>Symbol:</strong> ${summary.symbol}</p>
      <p><strong>Period:</strong> ${summary.startDate} to ${summary.endDate}</p>
      
      <h3 style="color: #1f2937; margin-top: 20px;">Performance Summary</h3>
      <table style="width: 100%; border-collapse: collapse;">
        <tr style="background: #f3f4f6;">
          <td style="padding: 8px; border: 1px solid #e5e7eb;">Initial Capital</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">$${summary.initialCapital.toLocaleString()}</td>
        </tr>
        <tr>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">Final Equity</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">$${summary.finalEquity.toLocaleString()}</td>
        </tr>
        <tr style="background: #f3f4f6;">
          <td style="padding: 8px; border: 1px solid #e5e7eb;">Total P&L</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb; color: ${pnlColor}; font-weight: bold;">${pnlSign}$${summary.totalPnL.toLocaleString()}</td>
        </tr>
        <tr>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">ROI</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb; color: ${pnlColor}; font-weight: bold;">${roiSign}${summary.roi.toFixed(2)}%</td>
        </tr>
        <tr style="background: #f3f4f6;">
          <td style="padding: 8px; border: 1px solid #e5e7eb;">Win Rate</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">${summary.winRate.toFixed(1)}%</td>
        </tr>
        <tr>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">Total Trades</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">${summary.totalTrades}</td>
        </tr>
        ${summary.sharpeRatio !== undefined ? `
        <tr style="background: #f3f4f6;">
          <td style="padding: 8px; border: 1px solid #e5e7eb;">Sharpe Ratio</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">${summary.sharpeRatio.toFixed(2)}</td>
        </tr>` : ''}
        ${summary.maxDrawdown !== undefined ? `
        <tr>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">Max Drawdown</td>
          <td style="padding: 8px; border: 1px solid #e5e7eb;">${summary.maxDrawdown.toFixed(2)}%</td>
        </tr>` : ''}
      </table>
      
      <p style="margin-top: 20px; color: #6b7280; font-size: 12px;">This is an automated notification from PineTest.</p>
    </div>
  `;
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
