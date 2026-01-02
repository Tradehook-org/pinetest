/**
 * Sample NinjaScript Strategies
 * These are example strategies demonstrating NinjaScript syntax and patterns
 */

export interface NinjaScriptSample {
  name: string;
  description: string;
  code: string;
}

export const ninjaScriptSamples: NinjaScriptSample[] = [
  {
    name: 'SMA Crossover Strategy',
    description: 'Classic moving average crossover strategy using fast and slow SMAs',
    code: `using System;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using NinjaTrader.NinjaScript;

namespace NinjaTrader.NinjaScript.Strategies
{
    public class SMACrossover : Strategy
    {
        private SMA fastSMA;
        private SMA slowSMA;

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Name = "SMA Crossover";
                Description = "Classic moving average crossover strategy";
                Calculate = Calculate.OnBarClose;
                
                FastPeriod = 10;
                SlowPeriod = 20;
            }
            else if (State == State.DataLoaded)
            {
                fastSMA = SMA(FastPeriod);
                slowSMA = SMA(SlowPeriod);
            }
        }

        protected override void OnBarUpdate()
        {
            if (CurrentBar < SlowPeriod) return;

            // Entry: Fast SMA crosses above Slow SMA
            if (CrossAbove(fastSMA, slowSMA, 1))
                EnterLong(1, "Long Entry");

            // Exit: Fast SMA crosses below Slow SMA
            if (CrossBelow(fastSMA, slowSMA, 1))
                ExitLong("Exit Long");
        }

        #region Properties
        [NinjaScriptProperty]
        [Range(1, int.MaxValue)]
        [Display(Name = "Fast Period", Order = 1, GroupName = "Parameters")]
        public int FastPeriod { get; set; }

        [NinjaScriptProperty]
        [Range(1, int.MaxValue)]
        [Display(Name = "Slow Period", Order = 2, GroupName = "Parameters")]
        public int SlowPeriod { get; set; }
        #endregion
    }
}`,
  },
  {
    name: 'RSI Mean Reversion',
    description: 'RSI-based mean reversion strategy with overbought/oversold levels',
    code: `using System;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using NinjaTrader.NinjaScript;

namespace NinjaTrader.NinjaScript.Strategies
{
    public class RSIMeanReversion : Strategy
    {
        private RSI rsi;

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Name = "RSI Mean Reversion";
                Description = "Mean reversion strategy using RSI overbought/oversold levels";
                Calculate = Calculate.OnBarClose;
                
                RSIPeriod = 14;
                OverboughtLevel = 70;
                OversoldLevel = 30;
                
                // Risk management
                SetStopLoss(CalculationMode.Ticks, 20);
                SetProfitTarget(CalculationMode.Ticks, 40);
            }
            else if (State == State.DataLoaded)
            {
                rsi = RSI(RSIPeriod, 3);
            }
        }

        protected override void OnBarUpdate()
        {
            if (CurrentBar < RSIPeriod) return;

            // Entry: RSI crosses above oversold level (bullish)
            if (CrossAbove(rsi, OversoldLevel, 1))
                EnterLong(1, "RSI Oversold");

            // Entry: RSI crosses below overbought level (bearish)
            if (CrossBelow(rsi, OverboughtLevel, 1))
                EnterShort(1, "RSI Overbought");

            // Exit long when RSI reaches overbought
            if (Position.MarketPosition == MarketPosition.Long && rsi[0] >= OverboughtLevel)
                ExitLong("RSI Exit Long");

            // Exit short when RSI reaches oversold
            if (Position.MarketPosition == MarketPosition.Short && rsi[0] <= OversoldLevel)
                ExitShort("RSI Exit Short");
        }

        #region Properties
        [NinjaScriptProperty]
        [Range(1, int.MaxValue)]
        [Display(Name = "RSI Period", Order = 1, GroupName = "Parameters")]
        public int RSIPeriod { get; set; }

        [NinjaScriptProperty]
        [Range(50, 100)]
        [Display(Name = "Overbought Level", Order = 2, GroupName = "Parameters")]
        public int OverboughtLevel { get; set; }

        [NinjaScriptProperty]
        [Range(0, 50)]
        [Display(Name = "Oversold Level", Order = 3, GroupName = "Parameters")]
        public int OversoldLevel { get; set; }
        #endregion
    }
}`,
  },
  {
    name: 'MACD Momentum Strategy',
    description: 'MACD histogram momentum strategy with signal line crossovers',
    code: `using System;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using NinjaTrader.NinjaScript;

namespace NinjaTrader.NinjaScript.Strategies
{
    public class MACDMomentum : Strategy
    {
        private MACD macd;

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Name = "MACD Momentum";
                Description = "MACD histogram momentum strategy";
                Calculate = Calculate.OnBarClose;
                
                FastPeriod = 12;
                SlowPeriod = 26;
                SignalPeriod = 9;
                
                // Risk management
                SetStopLoss(CalculationMode.Ticks, 30);
                SetProfitTarget(CalculationMode.Ticks, 60);
            }
            else if (State == State.DataLoaded)
            {
                macd = MACD(FastPeriod, SlowPeriod, SignalPeriod);
            }
        }

        protected override void OnBarUpdate()
        {
            if (CurrentBar < SlowPeriod + SignalPeriod) return;

            // MACD line crosses above Signal line (bullish)
            if (CrossAbove(macd.Default, macd.Avg, 1))
            {
                // Only enter if histogram is positive and growing
                if (macd.Diff[0] > 0 && macd.Diff[0] > macd.Diff[1])
                    EnterLong(1, "MACD Bullish");
            }

            // MACD line crosses below Signal line (bearish)
            if (CrossBelow(macd.Default, macd.Avg, 1))
            {
                // Only enter if histogram is negative and falling
                if (macd.Diff[0] < 0 && macd.Diff[0] < macd.Diff[1])
                    EnterShort(1, "MACD Bearish");
            }

            // Exit on opposite signal
            if (Position.MarketPosition == MarketPosition.Long && CrossBelow(macd.Default, macd.Avg, 1))
                ExitLong("MACD Exit Long");

            if (Position.MarketPosition == MarketPosition.Short && CrossAbove(macd.Default, macd.Avg, 1))
                ExitShort("MACD Exit Short");
        }

        #region Properties
        [NinjaScriptProperty]
        [Range(1, int.MaxValue)]
        [Display(Name = "Fast Period", Order = 1, GroupName = "Parameters")]
        public int FastPeriod { get; set; }

        [NinjaScriptProperty]
        [Range(1, int.MaxValue)]
        [Display(Name = "Slow Period", Order = 2, GroupName = "Parameters")]
        public int SlowPeriod { get; set; }

        [NinjaScriptProperty]
        [Range(1, int.MaxValue)]
        [Display(Name = "Signal Period", Order = 3, GroupName = "Parameters")]
        public int SignalPeriod { get; set; }
        #endregion
    }
}`,
  },
  {
    name: 'Bollinger Band Breakout',
    description: 'Bollinger Band breakout strategy with mean reversion exits',
    code: `using System;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using NinjaTrader.NinjaScript;

namespace NinjaTrader.NinjaScript.Strategies
{
    public class BollingerBreakout : Strategy
    {
        private Bollinger bb;
        private SMA middleBand;

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Name = "Bollinger Band Breakout";
                Description = "Breakout strategy using Bollinger Bands";
                Calculate = Calculate.OnBarClose;
                
                BBPeriod = 20;
                BBMultiplier = 2.0;
                
                // Risk management
                SetStopLoss(CalculationMode.Ticks, 25);
            }
            else if (State == State.DataLoaded)
            {
                bb = Bollinger(BBMultiplier, BBPeriod);
                middleBand = SMA(BBPeriod);
            }
        }

        protected override void OnBarUpdate()
        {
            if (CurrentBar < BBPeriod) return;

            // Breakout above upper band - momentum long
            if (Close[0] > bb.Upper[0] && Close[1] <= bb.Upper[1])
                EnterLong(1, "BB Upper Breakout");

            // Breakout below lower band - momentum short
            if (Close[0] < bb.Lower[0] && Close[1] >= bb.Lower[1])
                EnterShort(1, "BB Lower Breakout");

            // Exit long when price returns to middle band
            if (Position.MarketPosition == MarketPosition.Long && Close[0] <= middleBand[0])
                ExitLong("BB Mean Reversion");

            // Exit short when price returns to middle band
            if (Position.MarketPosition == MarketPosition.Short && Close[0] >= middleBand[0])
                ExitShort("BB Mean Reversion");
        }

        #region Properties
        [NinjaScriptProperty]
        [Range(1, int.MaxValue)]
        [Display(Name = "BB Period", Order = 1, GroupName = "Parameters")]
        public int BBPeriod { get; set; }

        [NinjaScriptProperty]
        [Range(0.1, 5.0)]
        [Display(Name = "BB Multiplier", Order = 2, GroupName = "Parameters")]
        public double BBMultiplier { get; set; }
        #endregion
    }
}`,
  },
  {
    name: 'EMA Trend Following',
    description: 'Trend following strategy using EMA alignment and ATR-based stops',
    code: `using System;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using NinjaTrader.NinjaScript;

namespace NinjaTrader.NinjaScript.Strategies
{
    public class EMATrendFollowing : Strategy
    {
        private EMA fastEMA;
        private EMA mediumEMA;
        private EMA slowEMA;
        private ATR atr;

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Name = "EMA Trend Following";
                Description = "Trend following with triple EMA alignment";
                Calculate = Calculate.OnBarClose;
                
                FastPeriod = 8;
                MediumPeriod = 21;
                SlowPeriod = 55;
                ATRPeriod = 14;
                ATRMultiplier = 2.0;
            }
            else if (State == State.DataLoaded)
            {
                fastEMA = EMA(FastPeriod);
                mediumEMA = EMA(MediumPeriod);
                slowEMA = EMA(SlowPeriod);
                atr = ATR(ATRPeriod);
            }
        }

        protected override void OnBarUpdate()
        {
            if (CurrentBar < SlowPeriod) return;

            bool bullishAlignment = fastEMA[0] > mediumEMA[0] && mediumEMA[0] > slowEMA[0];
            bool bearishAlignment = fastEMA[0] < mediumEMA[0] && mediumEMA[0] < slowEMA[0];

            // Entry: All EMAs aligned bullish + fast crosses above medium
            if (bullishAlignment && CrossAbove(fastEMA, mediumEMA, 1))
            {
                EnterLong(1, "Trend Long");
                // Dynamic stop based on ATR
                SetStopLoss(CalculationMode.Price, Close[0] - ATRMultiplier * atr[0]);
            }

            // Entry: All EMAs aligned bearish + fast crosses below medium
            if (bearishAlignment && CrossBelow(fastEMA, mediumEMA, 1))
            {
                EnterShort(1, "Trend Short");
                SetStopLoss(CalculationMode.Price, Close[0] + ATRMultiplier * atr[0]);
            }

            // Exit when trend alignment breaks
            if (Position.MarketPosition == MarketPosition.Long && !bullishAlignment)
                ExitLong("Trend Break");

            if (Position.MarketPosition == MarketPosition.Short && !bearishAlignment)
                ExitShort("Trend Break");
        }

        #region Properties
        [NinjaScriptProperty]
        [Range(1, int.MaxValue)]
        [Display(Name = "Fast Period", Order = 1, GroupName = "Parameters")]
        public int FastPeriod { get; set; }

        [NinjaScriptProperty]
        [Range(1, int.MaxValue)]
        [Display(Name = "Medium Period", Order = 2, GroupName = "Parameters")]
        public int MediumPeriod { get; set; }

        [NinjaScriptProperty]
        [Range(1, int.MaxValue)]
        [Display(Name = "Slow Period", Order = 3, GroupName = "Parameters")]
        public int SlowPeriod { get; set; }

        [NinjaScriptProperty]
        [Range(1, int.MaxValue)]
        [Display(Name = "ATR Period", Order = 4, GroupName = "Parameters")]
        public int ATRPeriod { get; set; }

        [NinjaScriptProperty]
        [Range(0.5, 5.0)]
        [Display(Name = "ATR Multiplier", Order = 5, GroupName = "Parameters")]
        public double ATRMultiplier { get; set; }
        #endregion
    }
}`,
  },
];

// Default NinjaScript template for new strategies
export const defaultNinjaScriptTemplate = `using System;
using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using NinjaTrader.NinjaScript;

namespace NinjaTrader.NinjaScript.Strategies
{
    public class MyStrategy : Strategy
    {
        private SMA fastSMA;
        private SMA slowSMA;

        protected override void OnStateChange()
        {
            if (State == State.SetDefaults)
            {
                Name = "My Strategy";
                Description = "Custom NinjaScript strategy";
                Calculate = Calculate.OnBarClose;
                
                // Default parameters
                FastPeriod = 10;
                SlowPeriod = 20;
                
                // Risk management (optional)
                // SetStopLoss(CalculationMode.Ticks, 20);
                // SetProfitTarget(CalculationMode.Ticks, 40);
            }
            else if (State == State.DataLoaded)
            {
                // Initialize indicators
                fastSMA = SMA(FastPeriod);
                slowSMA = SMA(SlowPeriod);
            }
        }

        protected override void OnBarUpdate()
        {
            // Wait for enough bars
            if (CurrentBar < SlowPeriod) return;

            // Entry logic
            if (CrossAbove(fastSMA, slowSMA, 1))
                EnterLong(1, "Long Entry");

            // Exit logic
            if (CrossBelow(fastSMA, slowSMA, 1))
                ExitLong("Exit Long");
        }

        #region Properties
        [NinjaScriptProperty]
        [Range(1, int.MaxValue)]
        [Display(Name = "Fast Period", Order = 1, GroupName = "Parameters")]
        public int FastPeriod { get; set; }

        [NinjaScriptProperty]
        [Range(1, int.MaxValue)]
        [Display(Name = "Slow Period", Order = 2, GroupName = "Parameters")]
        public int SlowPeriod { get; set; }
        #endregion
    }
}`;
