// React and components
import { ReactNode } from 'react';

import DefinitionCard from '@components/DefinitionDeck/DefinitionCard';
import { TermDefinition } from '@utils/types';

const DefinitionDeck = (props: {
  definitions: TermDefinition[];
}): ReactNode => {
  const { definitions } = props;
  return (
    <div className="grow flex flex-col gap-4">
      {definitions.map((element, index) => {
        const definition = element as unknown as TermDefinition;

        return (
          <div
            key={`search-history-${definition.traditional}-${index}`}
            className="animate-appear"
          >
            <DefinitionCard definition={definition} />
          </div>
        );
      })}
    </div>
  );
};

export default DefinitionDeck;
