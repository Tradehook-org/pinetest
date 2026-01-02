export function RiskDisclosureFooter() {
  return (
    <footer className="bg-gray-950 border-t border-gray-800 mt-auto">
      <div className="container mx-auto px-4 py-8">
        <div className="text-center mb-6">
          <p className="text-gray-400 text-sm">
            © 2026 TradeHook by MTM Global Solutions LLC. All rights reserved.
          </p>
        </div>
        
        <div className="space-y-6 text-xs text-gray-500 max-w-4xl mx-auto">
          <div>
            <h4 className="text-gray-400 font-semibold mb-2">Risk Disclosure:</h4>
            <p>
              Futures, foreign currency and options trading contains substantial risk and is not for every investor. 
              An investor could potentially lose all or more than the initial investment. Risk capital is money that 
              can be lost without jeopardizing ones' financial security or lifestyle. Only risk capital should be used 
              for trading and only those with sufficient risk capital should consider trading. Past performance is not 
              necessarily indicative of future results.
            </p>
          </div>
          
          <div>
            <h4 className="text-gray-400 font-semibold mb-2">Hypothetical Performance Disclosure:</h4>
            <p>
              Hypothetical performance results have many inherent limitations, some of which are described below. 
              No representation is being made that any account will or is likely to achieve profits or losses similar 
              to those shown; in fact, there are frequently sharp differences between hypothetical performance results 
              and the actual results subsequently achieved by any particular trading program. One of the limitations 
              of hypothetical performance results is that they are generally prepared with the benefit of hindsight. 
              In addition, hypothetical trading does not involve financial risk, and no hypothetical trading record 
              can completely account for the impact of financial risk of actual trading. For example, the ability to 
              withstand losses or to adhere to a particular trading program in spite of trading losses are material 
              points which can also adversely affect actual trading results. There are numerous other factors related 
              to the markets in general or to the implementation of any specific trading program which cannot be fully 
              accounted for in the preparation of hypothetical performance results and all which can adversely affect 
              trading results.
            </p>
          </div>
          
          <div>
            <h4 className="text-gray-400 font-semibold mb-2">Live Trade Room Disclosure:</h4>
            <p>
              This presentation is for educational purposes only and the opinions expressed are those of the presenter 
              only. All trades presented should be considered hypothetical and should not be expected to be replicated 
              in a live trading account.
            </p>
          </div>
          
          <div>
            <h4 className="text-gray-400 font-semibold mb-2">Testimonial Disclosure:</h4>
            <p>
              Testimonials appearing on this website may not be representative of other clients or customers and is 
              not a guarantee of future performance or success.
            </p>
          </div>
          
          <div>
            <p className="text-gray-600">
              NinjaTrader® is a registered trademark of NinjaTrader Group, LLC. No NinjaTrader company has any 
              affiliation with the owner, developer, or provider of the products or services described herein, or 
              any interest, ownership or otherwise, in any such product or service, or endorses, recommends or 
              approves any such product or service.
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
