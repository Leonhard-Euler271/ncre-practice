import { ExternalLink } from 'lucide-preact'
import { type Question } from '../core/model'
import { sourceMode } from '../bank/archive'
import { groups, sources, sourceLabel, sourceURL, sheetsAnswer, type Origin } from '../bank/archive/sources'
export function OutLink({ url, label }: { url: string; label: string }) {
  return (
    <a class="link outlink" href={url} target="_blank" rel="noreferrer noopener">
      {label}
      <ExternalLink size={14} aria-hidden="true" />
    </a>
  )
}

export function SourceSteps({ o }: { o: Origin }) {
  return (
    <div class="o-explainer">
      <p>{o.reasoning}</p>
      {o.caution && (
        <p class="o-caution">
          <b>核对提示　</b>
          {o.caution}
        </p>
      )}
      {o.steps && (
        <ol class="o-guide">
          {o.steps.map((step) => (
            <li>{step}</li>
          ))}
        </ol>
      )}
    </div>
  )
}
export function SourceRecap({ q, origin: o }: { q: Question; origin: Origin }) {
  return (
    <div class="o-recap">
      <div class="align wrap gap8">
        <b>
          {groups[o.group].date} · {sourceLabel(o)}
        </b>
        <OutLink url={sourceURL(o)} label={sources[o.source].name} />
      </div>
      <p>
        <b>{sourceMode(o)}　</b>
        {sheetsAnswer(o) || o.focus}
      </p>
      <SourceSteps o={o} />
      {q.kind === 'case' && (
        <ol class="o-guide">
          {o.fields.map((f) => (
            <li>
              <b>
                {f.prompt}　{f.answers[0]}
              </b>
              <p>{f.why}</p>
            </li>
          ))}
        </ol>
      )}
      <a class="link" href={'#archive/' + o.group + '-' + q.id}>
        打开历年题解
      </a>
    </div>
  )
}
