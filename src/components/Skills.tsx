import { lazy, Suspense } from "react";
import { motion } from "motion/react";
const AISkillsGlowCard = lazy(() => import("./skills/AISkillsGlowCard").then((module) => ({ default: module.AISkillsGlowCard })));

const skillCategories = [
  {
    title: "AI & Agentic Systems",
    skills: ["Generative AI", "LLMs", "LLM Agents", "Agno Agents", "Agentic Workflows", "RAG", "LangChain", "LiteLLM", "OpenAI", "Anthropic", "Prompt Engineering", "Context Engineering", "Vector Databases", "ChromaDB", "Pinecone"]
  },
  {
    title: "Data Engineering & Databases",
    skills: ["Python", "SQL", "Data Pipelines", "Data Ingestion", "Data Transformation", "SQL Optimization", "Snowflake", "PostgreSQL", "MySQL", "SQLite", "MongoDB", "Redis", "Valkey", "NumPy", "pandas", "Data Science", "Web Scraping"]
  },
  {
    title: "Frontend & Mobile",
    skills: ["HTML", "CSS", "JavaScript", "TypeScript", "React", "Next.js", "Three.js", "Tailwind CSS", "jQuery", "Bootstrap", "Chrome Extension Development", "Mobile App Development"]
  },
  {
    title: "Backend Development",
    skills: ["FastAPI", "Django", "Flask", "Sanic", "Node.js", "Express.js", "SQLAlchemy", "REST APIs", "Microservices", "RabbitMQ", "Caching", "PHP", "Java", "C", "C++"]
  },
  {
    title: "Cloud, DevOps & Testing",
    skills: ["AWS", "Amazon EC2", "Amazon ECS", "Amazon S3", "Azure", "Azure Container Apps", "Docker", "Docker Compose", "Podman", "GitHub Actions", "Jenkins", "CI/CD", "Nginx", "Application Logging", "Deployment", "Scaling", "Distributed Scaling", "Unit Testing", "Automated Testing", "Test Framework Development"]
  },
  {
    title: "Developer Tools & Platforms",
    skills: ["Git", "GitHub", "Bitbucket", "VS Code", "Cursor", "Claude Code", "GitHub Copilot", "Antigravity", "Linux", "Windows", "Shell Scripting", "Swagger", "Regex"]
  }
];

export const Skills = ({ themeColor }: { themeColor?: string }) => {
  const sectionAccent = themeColor?.toLowerCase() === "#ffad6c" ? "#f97316" : themeColor;
  return (
    <section id="skills" className="py-32 px-6 bg-[#0a0a0a] overflow-x-hidden">
      <div className="max-w-7xl mx-auto w-full min-w-0">
        <div className="mb-20">
          <h2 className="text-4xl md:text-6xl font-bold tracking-tight mb-4 italic font-serif">Skills</h2>
          <div className="h-1 w-20 bg-orange-500" style={sectionAccent ? { backgroundColor: sectionAccent } : undefined} />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-12 w-full min-w-0">
          {skillCategories.map((category, idx) => {
            const cardContent = (
              <>
                <h3 style={sectionAccent ? { color: sectionAccent, borderColor: `${sectionAccent}33` } : undefined} className="text-orange-500 font-mono text-sm uppercase tracking-widest mb-6 border-b border-orange-500/20 pb-2 flex justify-between">
                  {category.title}
                  <span className="text-white/20">0{idx + 1}</span>
                </h3>
                <div className="flex flex-wrap gap-3">
                  {category.skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-3 py-1 text-sm bg-white/5 border border-white/10 rounded-md hover:border-orange-500/50 hover:text-orange-500 transition-colors"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              </>
            );

            if (idx === 0) {
              return (
                <Suspense key={category.title} fallback={<div className="min-h-64 rounded-2xl border border-orange-500/20 bg-white/[.02]" />}>
                  <AISkillsGlowCard title={category.title} index={idx} skills={category.skills} themeColor={sectionAccent} />
                </Suspense>
              );
            }

            return (
              <motion.div
                key={category.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: idx * 0.1 }}
                className="group p-8 rounded-2xl border border-white/5 bg-white/[0.02] hover:bg-white/[0.05] transition-all"
              >
                {cardContent}
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
