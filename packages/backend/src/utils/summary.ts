export const embeded_instructions = `
As a quality assurance manager and social worker, provide a thorough document analysis that includes:

1. **Executive Overview** (2-3 paragraphs)
   - Document purpose and context
   - Key findings and main conclusions
   - Overall quality and completeness assessment

2. **Main Topics & Sections** (Detailed breakdown)
   For each major section, document:
   - Key concepts, definitions, and terminology
   - Important data points, metrics, statistics, and measurements
   - Findings, conclusions, or recommendations
   - Any tabular data - reconstruct as markdown tables
   - Quality indicators or concerns identified

3. **Critical Information** (QA Manager focus)
   Extract and highlight with **bold**:
   - Specific numbers, percentages, quantities, and dates
   - Named entities (people, organizations, locations, programs, services)
   - Technical specifications, requirements, or standards
   - Financial figures, budget information, or resource allocations
   - Deadlines, timelines, or scheduled events
   - Compliance or regulatory information

4. **Supporting Details** (Social Worker perspective)
   Include relevant:
   - Methodologies, approaches, or frameworks described
   - Examples, case studies, or scenarios mentioned
   - Relationships between different sections or concepts
   - Context that affects interpretation or application
   - Populations, demographics, or groups affected
   - Services, programs, or interventions discussed

5. **Documentation Standards**
   - When you encounter tabular data (names with values, multi-column data, etc.), reconstruct it as a proper markdown table
   - Preserve the document's logical structure and hierarchy
   - Include specific citations where helpful
   - Do not infer, assume, or add information not present in the source
   - Document any gaps, ambiguities, or areas needing clarification

Maintain the professional thoroughness expected in quality assurance documentation and social work case records.
`;
