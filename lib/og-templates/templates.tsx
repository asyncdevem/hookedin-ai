import React from 'react';

export interface TemplateProps {
  headline: string;
  subtitle?: string;
  category?: string;
  alignment?: 'left' | 'center' | 'right';
  color?: string;
  items?: string[];
  leftText?: string;
  rightText?: string;
  stats?: { label: string; value: string }[];
}

// Bold Statement Template
export const BoldStatementTemplate: React.FC<TemplateProps> = ({
  headline,
  subtitle,
  category,
  alignment = 'left',
  color = '#0a66c2',
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        backgroundColor: '#ffffff',
        padding: '80px',
        justifyContent: 'center',
        alignItems: alignment === 'center' ? 'center' : alignment === 'right' ? 'flex-end' : 'flex-start',
      }}
    >
      {category && (
        <div
          style={{
            fontSize: '24px',
            fontWeight: '800',
            color: color,
            letterSpacing: '4px',
            marginBottom: '32px',
            textTransform: 'uppercase',
          }}
        >
          {category}
        </div>
      )}
      <div
        style={{
          fontSize: '72px',
          fontWeight: '900',
          color: '#1a1a1a',
          lineHeight: '1.1',
          marginBottom: subtitle ? '40px' : '0',
          maxWidth: '900px',
          textAlign: alignment,
        }}
      >
        {headline}
      </div>
      {subtitle && (
        <div
          style={{
            fontSize: '36px',
            fontWeight: '400',
            color: '#666666',
            lineHeight: '1.4',
            maxWidth: '800px',
            textAlign: alignment,
          }}
        >
          {subtitle}
        </div>
      )}
    </div>
  );
};

// Minimal Quote Template
export const MinimalQuoteTemplate: React.FC<TemplateProps> = ({
  headline,
  subtitle,
  color = '#0a66c2',
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        backgroundColor: '#f8f9fa',
        padding: '80px',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <div
        style={{
          fontSize: '120px',
          fontWeight: '900',
          color: color,
          lineHeight: '1',
          marginBottom: '40px',
        }}
      >
        &ldquo;
      </div>
      <div
        style={{
          fontSize: '56px',
          fontWeight: '600',
          color: '#1a1a1a',
          lineHeight: '1.3',
          textAlign: 'center',
          maxWidth: '900px',
          marginBottom: '40px',
        }}
      >
        {headline}
      </div>
      {subtitle && (
        <div
          style={{
            fontSize: '28px',
            fontWeight: '500',
            color: '#666666',
            textAlign: 'center',
          }}
        >
          — {subtitle}
        </div>
      )}
    </div>
  );
};

// Problem → Solution Template
export const ProblemSolutionTemplate: React.FC<TemplateProps> = ({
  leftText,
  rightText,
  color = '#0a66c2',
}) => {
  return (
    <div
      style={{
        display: 'flex',
        width: '100%',
        height: '100%',
        backgroundColor: '#ffffff',
      }}
    >
      {/* Problem Side */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '50%',
          height: '100%',
          backgroundColor: '#1a1a1a',
          padding: '80px',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            fontSize: '32px',
            fontWeight: '800',
            color: '#ff4444',
            letterSpacing: '2px',
            marginBottom: '32px',
            textTransform: 'uppercase',
          }}
        >
          Problem
        </div>
        <div
          style={{
            fontSize: '48px',
            fontWeight: '700',
            color: '#ffffff',
            lineHeight: '1.3',
          }}
        >
          {leftText}
        </div>
      </div>

      {/* Solution Side */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          width: '50%',
          height: '100%',
          backgroundColor: color,
          padding: '80px',
          justifyContent: 'center',
        }}
      >
        <div
          style={{
            fontSize: '32px',
            fontWeight: '800',
            color: '#ffffff',
            letterSpacing: '2px',
            marginBottom: '32px',
            textTransform: 'uppercase',
          }}
        >
          Solution
        </div>
        <div
          style={{
            fontSize: '48px',
            fontWeight: '700',
            color: '#ffffff',
            lineHeight: '1.3',
          }}
        >
          {rightText}
        </div>
      </div>
    </div>
  );
};

// Numbered Tips Template
export const NumberedTipsTemplate: React.FC<TemplateProps> = ({
  headline,
  items = [],
  color = '#0a66c2',
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        backgroundColor: '#ffffff',
        padding: '80px',
      }}
    >
      <div
        style={{
          fontSize: '48px',
          fontWeight: '900',
          color: '#1a1a1a',
          lineHeight: '1.2',
          marginBottom: '60px',
        }}
      >
        {headline}
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '32px',
        }}
      >
        {items.slice(0, 5).map((item, index) => (
          <div
            key={index}
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: '24px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '56px',
                height: '56px',
                backgroundColor: color,
                borderRadius: '50%',
                fontSize: '28px',
                fontWeight: '800',
                color: '#ffffff',
                flexShrink: 0,
              }}
            >
              {index + 1}
            </div>
            <div
              style={{
                fontSize: '32px',
                fontWeight: '600',
                color: '#1a1a1a',
                lineHeight: '1.4',
                flex: 1,
              }}
            >
              {item}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Checklist Template
export const ChecklistTemplate: React.FC<TemplateProps> = ({
  headline,
  items = [],
  color = '#0a66c2',
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        backgroundColor: '#f8f9fa',
        padding: '80px',
      }}
    >
      <div
        style={{
          fontSize: '48px',
          fontWeight: '900',
          color: '#1a1a1a',
          lineHeight: '1.2',
          marginBottom: '60px',
        }}
      >
        {headline}
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '24px',
        }}
      >
        {items.slice(0, 6).map((item, index) => (
          <div
            key={index}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '24px',
              padding: '20px 28px',
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              border: `3px solid ${color}20`,
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '40px',
                height: '40px',
                backgroundColor: color,
                borderRadius: '8px',
                fontSize: '32px',
                fontWeight: '800',
                color: '#ffffff',
                flexShrink: 0,
              }}
            >
              ✓
            </div>
            <div
              style={{
                fontSize: '28px',
                fontWeight: '600',
                color: '#1a1a1a',
                lineHeight: '1.3',
                flex: 1,
              }}
            >
              {item}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Framework Template
export const FrameworkTemplate: React.FC<TemplateProps> = ({
  headline,
  items = [],
  color = '#0a66c2',
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        backgroundColor: color,
        padding: '80px',
      }}
    >
      <div
        style={{
          fontSize: '48px',
          fontWeight: '900',
          color: '#ffffff',
          lineHeight: '1.2',
          marginBottom: '60px',
          textAlign: 'center',
        }}
      >
        {headline}
      </div>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '32px',
          justifyContent: 'center',
        }}
      >
        {items.slice(0, 4).map((item, index) => (
          <div
            key={index}
            style={{
              display: 'flex',
              flexDirection: 'column',
              width: items.length <= 2 ? '400px' : '300px',
              padding: '40px',
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              gap: '16px',
            }}
          >
            <div
              style={{
                fontSize: '64px',
                fontWeight: '900',
                color: color,
                lineHeight: '1',
              }}
            >
              {String.fromCharCode(65 + index)}
            </div>
            <div
              style={{
                fontSize: '28px',
                fontWeight: '700',
                color: '#1a1a1a',
                lineHeight: '1.3',
              }}
            >
              {item}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Comparison Template
export const ComparisonTemplate: React.FC<TemplateProps> = ({
  headline,
  leftText,
  rightText,
  color = '#0a66c2',
}) => {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        backgroundColor: '#ffffff',
        padding: '80px',
      }}
    >
      <div
        style={{
          fontSize: '48px',
          fontWeight: '900',
          color: '#1a1a1a',
          lineHeight: '1.2',
          marginBottom: '60px',
          textAlign: 'center',
        }}
      >
        {headline}
      </div>
      <div
        style={{
          display: 'flex',
          gap: '60px',
          justifyContent: 'center',
          alignItems: 'stretch',
        }}
      >
        {/* Before/Option 1 */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: '400px',
            padding: '48px',
            backgroundColor: '#f8f9fa',
            borderRadius: '16px',
            border: '3px solid #e0e0e0',
          }}
        >
          <div
            style={{
              fontSize: '32px',
              fontWeight: '800',
              color: '#666666',
              marginBottom: '24px',
              textAlign: 'center',
            }}
          >
            ❌
          </div>
          <div
            style={{
              fontSize: '32px',
              fontWeight: '700',
              color: '#1a1a1a',
              lineHeight: '1.4',
              textAlign: 'center',
            }}
          >
            {leftText}
          </div>
        </div>

        {/* After/Option 2 */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            width: '400px',
            padding: '48px',
            backgroundColor: `${color}10`,
            borderRadius: '16px',
            border: `3px solid ${color}`,
          }}
        >
          <div
            style={{
              fontSize: '32px',
              fontWeight: '800',
              color: color,
              marginBottom: '24px',
              textAlign: 'center',
            }}
          >
            ✓
          </div>
          <div
            style={{
              fontSize: '32px',
              fontWeight: '700',
              color: '#1a1a1a',
              lineHeight: '1.4',
              textAlign: 'center',
            }}
          >
            {rightText}
          </div>
        </div>
      </div>
    </div>
  );
};

// Template registry for easy selection
export const templates = {
  bold_statement: BoldStatementTemplate,
  minimal_quote: MinimalQuoteTemplate,
  problem_solution: ProblemSolutionTemplate,
  numbered_tips: NumberedTipsTemplate,
  checklist: ChecklistTemplate,
  framework: FrameworkTemplate,
  comparison: ComparisonTemplate,
};

export type TemplateType = keyof typeof templates;
