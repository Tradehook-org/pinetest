import Editor, { OnMount, BeforeMount } from '@monaco-editor/react';
import { useCallback, useRef, useEffect } from 'react';
import type { editor, languages } from 'monaco-editor';

export type ScriptType = 'pine' | 'ninjascript';

interface StrategyEditorProps {
  value: string;
  onChange: (value: string) => void;
  scriptType: ScriptType;
  height?: string;
  readOnly?: boolean;
}

// Pine Script autocomplete suggestions
const pineScriptSuggestions = [
  { label: 'strategy', kind: 'Function', insertText: 'strategy("${1:Strategy Name}", overlay=${2:true})', documentation: 'Declare a strategy' },
  { label: 'indicator', kind: 'Function', insertText: 'indicator("${1:Indicator Name}", overlay=${2:false})', documentation: 'Declare an indicator' },
  { label: 'ta.sma', kind: 'Function', insertText: 'ta.sma(${1:close}, ${2:14})', documentation: 'Simple Moving Average' },
  { label: 'ta.ema', kind: 'Function', insertText: 'ta.ema(${1:close}, ${2:14})', documentation: 'Exponential Moving Average' },
  { label: 'ta.rsi', kind: 'Function', insertText: 'ta.rsi(${1:close}, ${2:14})', documentation: 'Relative Strength Index' },
  { label: 'ta.macd', kind: 'Function', insertText: 'ta.macd(${1:close}, ${2:12}, ${3:26}, ${4:9})', documentation: 'MACD indicator' },
  { label: 'ta.crossover', kind: 'Function', insertText: 'ta.crossover(${1:series1}, ${2:series2})', documentation: 'Returns true when series1 crosses above series2' },
  { label: 'ta.crossunder', kind: 'Function', insertText: 'ta.crossunder(${1:series1}, ${2:series2})', documentation: 'Returns true when series1 crosses below series2' },
  { label: 'strategy.entry', kind: 'Function', insertText: 'strategy.entry("${1:id}", strategy.${2|long,short|})', documentation: 'Enter a trade' },
  { label: 'strategy.close', kind: 'Function', insertText: 'strategy.close("${1:id}")', documentation: 'Close a trade' },
  { label: 'strategy.exit', kind: 'Function', insertText: 'strategy.exit("${1:id}", from_entry="${2:entry_id}", stop=${3:stopPrice}, limit=${4:limitPrice})', documentation: 'Exit with stop/limit' },
  { label: 'input.int', kind: 'Function', insertText: 'input.int(${1:14}, "${2:Length}")', documentation: 'Integer input parameter' },
  { label: 'input.float', kind: 'Function', insertText: 'input.float(${1:1.0}, "${2:Multiplier}")', documentation: 'Float input parameter' },
  { label: 'plot', kind: 'Function', insertText: 'plot(${1:series}, "${2:Title}", color=${3:color.blue})', documentation: 'Plot a series' },
];

// NinjaScript autocomplete suggestions
const ninjaScriptSuggestions = [
  // Class structure
  { label: 'OnStateChange', kind: 'Method', insertText: 'protected override void OnStateChange()\n{\n\tif (State == State.SetDefaults)\n\t{\n\t\tName = "${1:StrategyName}";\n\t\tDescription = "${2:Description}";\n\t\tCalculate = Calculate.OnBarClose;\n\t}\n\telse if (State == State.DataLoaded)\n\t{\n\t\t${3:// Initialize indicators}\n\t}\n}', documentation: 'State change handler for initialization' },
  { label: 'OnBarUpdate', kind: 'Method', insertText: 'protected override void OnBarUpdate()\n{\n\tif (CurrentBar < ${1:20}) return;\n\t\n\t${2:// Strategy logic}\n}', documentation: 'Called on each bar update' },
  
  // Entry methods
  { label: 'EnterLong', kind: 'Method', insertText: 'EnterLong(${1:quantity}, "${2:signalName}");', documentation: 'Enter a long position' },
  { label: 'EnterShort', kind: 'Method', insertText: 'EnterShort(${1:quantity}, "${2:signalName}");', documentation: 'Enter a short position' },
  { label: 'EnterLongLimit', kind: 'Method', insertText: 'EnterLongLimit(${1:quantity}, ${2:limitPrice}, "${3:signalName}");', documentation: 'Enter long with limit order' },
  { label: 'EnterShortLimit', kind: 'Method', insertText: 'EnterShortLimit(${1:quantity}, ${2:limitPrice}, "${3:signalName}");', documentation: 'Enter short with limit order' },
  
  // Exit methods
  { label: 'ExitLong', kind: 'Method', insertText: 'ExitLong("${1:signalName}");', documentation: 'Exit long position' },
  { label: 'ExitShort', kind: 'Method', insertText: 'ExitShort("${1:signalName}");', documentation: 'Exit short position' },
  
  // Stop/Target
  { label: 'SetStopLoss', kind: 'Method', insertText: 'SetStopLoss(CalculationMode.Ticks, ${1:20});', documentation: 'Set stop loss in ticks' },
  { label: 'SetProfitTarget', kind: 'Method', insertText: 'SetProfitTarget(CalculationMode.Ticks, ${1:40});', documentation: 'Set profit target in ticks' },
  { label: 'SetTrailStop', kind: 'Method', insertText: 'SetTrailStop(CalculationMode.Ticks, ${1:20});', documentation: 'Set trailing stop in ticks' },
  
  // Indicators
  { label: 'SMA', kind: 'Function', insertText: 'SMA(${1:Close}, ${2:14})[0]', documentation: 'Simple Moving Average' },
  { label: 'EMA', kind: 'Function', insertText: 'EMA(${1:Close}, ${2:14})[0]', documentation: 'Exponential Moving Average' },
  { label: 'RSI', kind: 'Function', insertText: 'RSI(${1:14}, ${2:3})[0]', documentation: 'Relative Strength Index' },
  { label: 'MACD', kind: 'Function', insertText: 'MACD(${1:12}, ${2:26}, ${3:9})', documentation: 'MACD indicator' },
  { label: 'ATR', kind: 'Function', insertText: 'ATR(${1:14})[0]', documentation: 'Average True Range' },
  { label: 'BollingerBands', kind: 'Function', insertText: 'Bollinger(${1:Close}, ${2:2}, ${3:20})', documentation: 'Bollinger Bands' },
  
  // Cross functions
  { label: 'CrossAbove', kind: 'Function', insertText: 'CrossAbove(${1:series1}, ${2:series2}, ${3:1})', documentation: 'Returns true when series1 crosses above series2' },
  { label: 'CrossBelow', kind: 'Function', insertText: 'CrossBelow(${1:series1}, ${2:series2}, ${3:1})', documentation: 'Returns true when series1 crosses below series2' },
  
  // Properties
  { label: 'Close', kind: 'Property', insertText: 'Close[${1:0}]', documentation: 'Close price series' },
  { label: 'Open', kind: 'Property', insertText: 'Open[${1:0}]', documentation: 'Open price series' },
  { label: 'High', kind: 'Property', insertText: 'High[${1:0}]', documentation: 'High price series' },
  { label: 'Low', kind: 'Property', insertText: 'Low[${1:0}]', documentation: 'Low price series' },
  { label: 'Volume', kind: 'Property', insertText: 'Volume[${1:0}]', documentation: 'Volume series' },
  { label: 'CurrentBar', kind: 'Property', insertText: 'CurrentBar', documentation: 'Current bar index' },
  { label: 'TickSize', kind: 'Property', insertText: 'TickSize', documentation: 'Minimum price movement' },
  
  // State enum
  { label: 'State.SetDefaults', kind: 'Enum', insertText: 'State.SetDefaults', documentation: 'Initialization state for defaults' },
  { label: 'State.Configure', kind: 'Enum', insertText: 'State.Configure', documentation: 'Configuration state' },
  { label: 'State.DataLoaded', kind: 'Enum', insertText: 'State.DataLoaded', documentation: 'Data loaded state' },
  
  // Calculate enum
  { label: 'Calculate.OnBarClose', kind: 'Enum', insertText: 'Calculate.OnBarClose', documentation: 'Calculate on bar close' },
  { label: 'Calculate.OnEachTick', kind: 'Enum', insertText: 'Calculate.OnEachTick', documentation: 'Calculate on each tick' },
  
  // NinjaScriptProperty attribute
  { label: 'NinjaScriptProperty', kind: 'Snippet', insertText: '[NinjaScriptProperty]\n[Range(${1:1}, int.MaxValue)]\n[Display(Name = "${2:PropertyName}", Order = ${3:1}, GroupName = "Parameters")]\npublic int ${4:PropertyName} { get; set; }', documentation: 'Define a strategy parameter' },
];

export default function StrategyEditor({ 
  value, 
  onChange, 
  scriptType,
  height = '500px', 
  readOnly = false 
}: StrategyEditorProps) {
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof import('monaco-editor') | null>(null);

  const handleBeforeMount: BeforeMount = useCallback((monaco) => {
    monacoRef.current = monaco;
    
    // Define Pine Script theme
    monaco.editor.defineTheme('pine-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: 'C586C0' },
        { token: 'type', foreground: '4EC9B0' },
        { token: 'function', foreground: 'DCDCAA' },
        { token: 'number', foreground: 'B5CEA8' },
        { token: 'string', foreground: 'CE9178' },
        { token: 'comment', foreground: '6A9955' },
      ],
      colors: {
        'editor.background': '#1a1f2e',
        'editor.foreground': '#D4D4D4',
        'editorLineNumber.foreground': '#858585',
        'editorCursor.foreground': '#AEAFAD',
        'editor.selectionBackground': '#264F78',
        'editor.inactiveSelectionBackground': '#3A3D41',
      }
    });

    // Define NinjaScript theme (C# based with custom colors)
    monaco.editor.defineTheme('ninja-dark', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: 'keyword', foreground: '569CD6' },
        { token: 'type', foreground: '4EC9B0' },
        { token: 'function', foreground: 'DCDCAA' },
        { token: 'number', foreground: 'B5CEA8' },
        { token: 'string', foreground: 'CE9178' },
        { token: 'comment', foreground: '6A9955' },
        { token: 'class', foreground: '4EC9B0' },
        { token: 'interface', foreground: 'B8D7A3' },
        { token: 'namespace', foreground: '4EC9B0' },
      ],
      colors: {
        'editor.background': '#1E1E2E',
        'editor.foreground': '#D4D4D4',
        'editorLineNumber.foreground': '#858585',
        'editorCursor.foreground': '#AEAFAD',
        'editor.selectionBackground': '#264F78',
        'editor.inactiveSelectionBackground': '#3A3D41',
      }
    });

    // Register Pine Script autocomplete provider
    monaco.languages.registerCompletionItemProvider('javascript', {
      provideCompletionItems: (_model: unknown, position: { lineNumber: number; column: number }) => {
        const suggestions = pineScriptSuggestions.map(s => ({
          label: s.label,
          kind: monaco.languages.CompletionItemKind[s.kind as keyof typeof monaco.languages.CompletionItemKind] || monaco.languages.CompletionItemKind.Function,
          insertText: s.insertText,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: s.documentation,
          range: {
            startLineNumber: position.lineNumber,
            startColumn: position.column,
            endLineNumber: position.lineNumber,
            endColumn: position.column,
          }
        }));
        return { suggestions };
      }
    });

    // Register NinjaScript (C#) autocomplete provider
    monaco.languages.registerCompletionItemProvider('csharp', {
      provideCompletionItems: (_model: unknown, position: { lineNumber: number; column: number }) => {
        const suggestions = ninjaScriptSuggestions.map(s => ({
          label: s.label,
          kind: monaco.languages.CompletionItemKind[s.kind as keyof typeof monaco.languages.CompletionItemKind] || monaco.languages.CompletionItemKind.Function,
          insertText: s.insertText,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          documentation: s.documentation,
          range: {
            startLineNumber: position.lineNumber,
            startColumn: position.column,
            endLineNumber: position.lineNumber,
            endColumn: position.column,
          }
        }));
        return { suggestions };
      }
    });
  }, []);

  const handleMount: OnMount = useCallback((editor) => {
    editorRef.current = editor;
    editor.focus();
  }, []);

  const handleChange = useCallback((newValue: string | undefined) => {
    onChange(newValue || '');
  }, [onChange]);

  // Get language and theme based on script type
  const language = scriptType === 'ninjascript' ? 'csharp' : 'javascript';
  const theme = scriptType === 'ninjascript' ? 'ninja-dark' : 'pine-dark';

  return (
    <div className="border border-border rounded-lg overflow-hidden">
      <Editor
        height={height}
        language={language}
        value={value}
        onChange={handleChange}
        beforeMount={handleBeforeMount}
        onMount={handleMount}
        theme={theme}
        options={{
          readOnly,
          minimap: { enabled: false },
          fontSize: 14,
          lineNumbers: 'on',
          scrollBeyondLastLine: false,
          automaticLayout: true,
          tabSize: 4,
          wordWrap: 'on',
          folding: true,
          renderLineHighlight: 'line',
          suggestOnTriggerCharacters: true,
          quickSuggestions: true,
          acceptSuggestionOnEnter: 'on',
        }}
      />
    </div>
  );
}
